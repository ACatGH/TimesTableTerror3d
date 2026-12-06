import * as THREE from 'three';
import { WORLD_HALF_SIZE } from '../hero/movement.js';
import { createSeededRng } from '../engine/rng.js';
import { getThemeForWorld } from './themes.js';

// Block-style helper: one cube mesh at a grid position.
const cubeGeo = new THREE.BoxGeometry(1, 1, 1);
function block(color, x, y, z, sx = 1, sy = 1, sz = 1) {
  const mat = new THREE.MeshLambertMaterial({ color });
  const m = new THREE.Mesh(cubeGeo, mat);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y + sy / 2, z);
  return m;
}

/**
 * Build a generic world level from a theme's prop descriptors.
 *
 * Returns the group plus the obstacle colliders used for collisions
 * (circle or box obstacles depending on each prop's collider type).
 *
 * @param {number} worldId  the world identifier (1–6)
 * @returns {{ group: THREE.Group, obstacles: Array, spawn: { x: number, z: number } }}
 * @throws {Error} if the worldId has no theme
 */
export function buildWorldLevel(worldId) {
  const theme = getThemeForWorld(worldId);
  if (!theme) {
    throw new Error(`buildWorldLevel: no theme for world id ${worldId}`);
  }

  const group = new THREE.Group();
  const obstacles = [];

  // Ground plane.
  const size = WORLD_HALF_SIZE * 2;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshLambertMaterial({ color: theme.ground }),
  );
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);

  // Dirt path running east-west through the middle.
  const path = new THREE.Mesh(
    new THREE.PlaneGeometry(size, 3),
    new THREE.MeshLambertMaterial({ color: 0xc8a165 }),
  );
  path.rotation.x = -Math.PI / 2;
  path.position.y = 0.01;
  group.add(path);

  // Place props from the theme, using the same seed as the meadow so the
  // layout is deterministic and reproducible in tests.
  const rand = createSeededRng(worldId * 13 + 7);

  for (const prop of theme.props) {
    const count = prop.count ?? 10;
    let placed = 0;
    let tries = 0;
    const maxTries = count * 60; // allow up to 60 attempts per prop

    while (placed < count && tries < maxTries) {
      tries++;
      const x = (rand() * 2 - 1) * (WORLD_HALF_SIZE - 2);
      const z = (rand() * 2 - 1) * (WORLD_HALF_SIZE - 2);
      if (Math.abs(z) < 3) continue; // keep the path clear
      if (Math.hypot(x, z) < 4) continue; // keep the spawn clear
      if (obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < 3.5)) continue;

      const w = prop.width ?? 1;
      const h = prop.height ?? 1;
      const d = prop.depth ?? 1;

      if (prop.type === 'tree') {
        // Tree: trunk + leaves (two meshes, one circle collider).
        const trunk = block(prop.color, x, 0, z, w, h, d);
        group.add(trunk);
        if (prop.accent !== undefined) {
          const leaves = block(prop.accent, x, h, z, w * 3.5, 2, w * 3.5);
          group.add(leaves);
        }
        obstacles.push({ x, z, r: w / 2 + 0.2 });
      } else if (prop.type === 'cactus') {
        // Cactus: single tall block.
        group.add(block(prop.color, x, 0, z, w, h, d));
        obstacles.push({ x, z, r: w / 2 + 0.2 });
      } else if (prop.type === 'bush') {
        // Bush: small rounded block.
        group.add(block(prop.color, x, 0, z, w, h, d));
        obstacles.push({ x, z, r: w / 2 + 0.2 });
      } else if (prop.type === 'ice_spike') {
        // Ice spike: tall narrow block.
        group.add(block(prop.color, x, 0, z, w, h, d));
        obstacles.push({ x, z, r: w / 2 + 0.2 });
      } else if (prop.type === 'obsidian') {
        // Obsidian: tall dark block.
        group.add(block(prop.color, x, 0, z, w, h, d));
        obstacles.push({ x, z, r: w / 2 + 0.2 });
      } else if (prop.type === 'cloud') {
        // Cloud: floating block, no collider.
        const cloud = block(prop.color, x, h + 5, z, w, h, d);
        group.add(cloud);
        // No obstacle — clouds are decorative and pass-through.
      } else {
        // Default: box-shaped prop (stone, rock, ice_block, lava_rock, castle_wall).
        const hw = w / 2;
        const hd = d / 2;
        if (prop.accent !== undefined) {
          // Two-tone prop: main body + accent top.
          group.add(block(prop.color, x, 0, z, w, h, d));
          group.add(block(prop.accent, x, h, z, w * 0.8, 0.5, d * 0.8));
        } else {
          group.add(block(prop.color, x, 0, z, w, h, d));
        }
        if (prop.collider !== 'none') {
          obstacles.push({ kind: 'box', x, z, hw, hd });
        }
      }

      placed++;
    }
  }

  return { group, obstacles, spawn: { x: 0, z: 0 } };
}

/**
 * Build the World 1 meadow: flat grass, a dirt path, trees and stone blocks.
 * Returns the group plus the obstacle colliders used for collisions
 * (tree-trunk circles and block boxes, see src/world/collision.js).
 *
 * This function preserves the original hand-tuned meadow layout (seed 7,
 * fixed 40-iteration tree loop, stone range WORLD_HALF_SIZE - 3, leaf
 * width 2.2) for backward compatibility. It does NOT delegate to
 * buildWorldLevel(1), which uses a generic algorithm that produces a
 * different layout.
 */
export function buildMeadow() {
  const group = new THREE.Group();
  const obstacles = [];

  const size = WORLD_HALF_SIZE * 2;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshLambertMaterial({ color: 0x6abf4b }),
  );
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);

  // Dirt path running east-west through the middle.
  const path = new THREE.Mesh(
    new THREE.PlaneGeometry(size, 3),
    new THREE.MeshLambertMaterial({ color: 0xc8a165 }),
  );
  path.rotation.x = -Math.PI / 2;
  path.position.y = 0.01;
  group.add(path);

  // Deterministic tree placement so the level looks the same every time.
  const rand = createSeededRng(7);
  for (let i = 0; i < 40; i++) {
    const x = (rand() * 2 - 1) * (WORLD_HALF_SIZE - 2);
    const z = (rand() * 2 - 1) * (WORLD_HALF_SIZE - 2);
    if (Math.abs(z) < 3) continue; // keep the path clear
    if (Math.hypot(x, z) < 4) continue; // keep the spawn clear
    const trunk = block(0x8b5a2b, x, 0, z, 0.6, 2, 0.6);
    const leaves = block(0x2e8b3a, x, 2, z, 2.2, 2, 2.2);
    group.add(trunk, leaves);
    obstacles.push({ x, z, r: 0.5 });
  }

  // A few block obstacles (stone blocks) scattered with the same deterministic
  // randomness: kept off the path, clear of the spawn and spaced out from the
  // trees and each other. Each gets a box collider matching its footprint.
  const BLOCK_HALF = 0.9; // matches the 1.8 x 1.8 mesh below
  let placed = 0;
  let tries = 0;
  while (placed < 5 && tries < 300) {
    tries++;
    const x = (rand() * 2 - 1) * (WORLD_HALF_SIZE - 3);
    const z = (rand() * 2 - 1) * (WORLD_HALF_SIZE - 3);
    if (Math.abs(z) < 3) continue;
    if (Math.hypot(x, z) < 5) continue;
    if (obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < 3.5)) continue;
    group.add(block(0x8d99ae, x, 0, z, BLOCK_HALF * 2, 1.2, BLOCK_HALF * 2));
    obstacles.push({ kind: 'box', x, z, hw: BLOCK_HALF, hd: BLOCK_HALF });
    placed++;
  }

  return { group, obstacles, spawn: { x: 0, z: 0 } };
}
