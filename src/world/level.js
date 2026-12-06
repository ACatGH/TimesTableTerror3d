import * as THREE from 'three';
import { WORLD_HALF_SIZE } from '../hero/movement.js';
import { createSeededRng } from '../engine/rng.js';
import { getThemeForWorld } from './themes.js';

// Shared cube geometry for all block-style props.
const cubeGeo = new THREE.BoxGeometry(1, 1, 1);

// Cache materials by color to avoid allocating duplicates.
const materialCache = new Map();
function getMaterial(color) {
  if (!materialCache.has(color)) {
    materialCache.set(color, new THREE.MeshLambertMaterial({ color }));
  }
  return materialCache.get(color);
}

/**
 * Create an InstancedMesh batch from a list of block descriptors.
 * Each descriptor: { color, x, y, z, sx, sy, sz }.
 * All instances share the same geometry and a material per color.
 *
 * For simplicity, we group by color. Each color group becomes one InstancedMesh.
 *
 * @param {Array<{ color: number, x: number, y: number, z: number, sx: number, sy: number, sz: number }>} descriptors
 * @param {THREE.Group} group to add the instanced meshes to
 */
function addInstancedBatch(descriptors, group) {
  if (descriptors.length === 0) return;

  // Group by color.
  const byColor = new Map();
  for (const d of descriptors) {
    if (!byColor.has(d.color)) byColor.set(d.color, []);
    byColor.get(d.color).push(d);
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  for (const [color, items] of byColor) {
    const mesh = new THREE.InstancedMesh(cubeGeo, getMaterial(color), items.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < items.length; i++) {
      const d = items[i];
      position.set(d.x, d.y + d.sy / 2, d.z);
      quaternion.identity();
      scale.set(d.sx, d.sy, d.sz);
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(i, matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }
}

/**
 * Build a generic world level from a theme's prop descriptors.
 *
 * Returns the group plus the obstacle colliders used for collisions
 * (circle or box obstacles depending on each prop's collider type).
 *
 * Props are batched into InstancedMesh objects grouped by color, reducing
 * draw calls from ~70-120 individual meshes down to ~3-6 instanced batches.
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
    getMaterial(theme.ground),
  );
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);

  // Dirt path running east-west through the middle.
  const path = new THREE.Mesh(
    new THREE.PlaneGeometry(size, 3),
    getMaterial(0xc8a165),
  );
  path.rotation.x = -Math.PI / 2;
  path.position.y = 0.01;
  group.add(path);

  // Place props from the theme, using the same seed as the meadow so the
  // layout is deterministic and reproducible in tests.
  const rand = createSeededRng(worldId * 13 + 7);

  // Collect all block descriptors for instancing.
  const blockDescriptors = [];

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
        blockDescriptors.push({ color: prop.color, x, y: 0, z, sx: w, sy: h, sz: d });
        if (prop.accent !== undefined) {
          blockDescriptors.push({ color: prop.accent, x, y: h, z, sx: w * 3.5, sy: 2, sz: w * 3.5 });
        }
        obstacles.push({ x, z, r: w / 2 + 0.2 });
      } else if (prop.type === 'cactus') {
        // Cactus: single tall block.
        blockDescriptors.push({ color: prop.color, x, y: 0, z, sx: w, sy: h, sz: d });
        obstacles.push({ x, z, r: w / 2 + 0.2 });
      } else if (prop.type === 'bush') {
        // Bush: small rounded block.
        blockDescriptors.push({ color: prop.color, x, y: 0, z, sx: w, sy: h, sz: d });
        obstacles.push({ x, z, r: w / 2 + 0.2 });
      } else if (prop.type === 'ice_spike') {
        // Ice spike: tall narrow block.
        blockDescriptors.push({ color: prop.color, x, y: 0, z, sx: w, sy: h, sz: d });
        obstacles.push({ x, z, r: w / 2 + 0.2 });
      } else if (prop.type === 'obsidian') {
        // Obsidian: tall dark block.
        blockDescriptors.push({ color: prop.color, x, y: 0, z, sx: w, sy: h, sz: d });
        obstacles.push({ x, z, r: w / 2 + 0.2 });
      } else if (prop.type === 'cloud') {
        // Cloud: floating block, no collider.
        blockDescriptors.push({ color: prop.color, x, y: h + 5, z, sx: w, sy: h, sz: d });
        // No obstacle — clouds are decorative and pass-through.
      } else {
        // Default: box-shaped prop (stone, rock, ice_block, lava_rock, castle_wall).
        const hw = w / 2;
        const hd = d / 2;
        blockDescriptors.push({ color: prop.color, x, y: 0, z, sx: w, sy: h, sz: d });
        if (prop.accent !== undefined) {
          // Two-tone prop: main body + accent top.
          blockDescriptors.push({ color: prop.accent, x, y: h, z, sx: w * 0.8, sy: 0.5, sz: d * 0.8 });
        }
        if (prop.collider !== 'none') {
          obstacles.push({ kind: 'box', x, z, hw, hd });
        }
      }

      placed++;
    }
  }

  // Add all collected blocks as instanced batches.
  addInstancedBatch(blockDescriptors, group);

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
 *
 * Props are batched into InstancedMesh objects: tree trunks, tree leaves,
 * and stone blocks each become one instanced batch, reducing draw calls
 * from ~69 individual meshes to ~5 (2 planes + 3 instanced batches).
 */
export function buildMeadow() {
  const group = new THREE.Group();
  const obstacles = [];

  const size = WORLD_HALF_SIZE * 2;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    getMaterial(0x6abf4b),
  );
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);

  // Dirt path running east-west through the middle.
  const path = new THREE.Mesh(
    new THREE.PlaneGeometry(size, 3),
    getMaterial(0xc8a165),
  );
  path.rotation.x = -Math.PI / 2;
  path.position.y = 0.01;
  group.add(path);

  // Deterministic tree placement so the level looks the same every time.
  const rand = createSeededRng(7);
  const trunkDescriptors = [];
  const leafDescriptors = [];

  for (let i = 0; i < 40; i++) {
    const x = (rand() * 2 - 1) * (WORLD_HALF_SIZE - 2);
    const z = (rand() * 2 - 1) * (WORLD_HALF_SIZE - 2);
    if (Math.abs(z) < 3) continue; // keep the path clear
    if (Math.hypot(x, z) < 4) continue; // keep the spawn clear
    trunkDescriptors.push({ color: 0x8b5a2b, x, y: 0, z, sx: 0.6, sy: 2, sz: 0.6 });
    leafDescriptors.push({ color: 0x2e8b3a, x, y: 2, z, sx: 2.2, sy: 2, sz: 2.2 });
    obstacles.push({ x, z, r: 0.5 });
  }

  // A few block obstacles (stone blocks) scattered with the same deterministic
  // randomness: kept off the path, clear of the spawn and spaced out from the
  // trees and each other. Each gets a box collider matching its footprint.
  const BLOCK_HALF = 0.9; // matches the 1.8 x 1.8 mesh below
  const stoneDescriptors = [];
  let placed = 0;
  let tries = 0;
  while (placed < 5 && tries < 300) {
    tries++;
    const x = (rand() * 2 - 1) * (WORLD_HALF_SIZE - 3);
    const z = (rand() * 2 - 1) * (WORLD_HALF_SIZE - 3);
    if (Math.abs(z) < 3) continue;
    if (Math.hypot(x, z) < 5) continue;
    if (obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < 3.5)) continue;
    stoneDescriptors.push({ color: 0x8d99ae, x, y: 0, z, sx: BLOCK_HALF * 2, sy: 1.2, sz: BLOCK_HALF * 2 });
    obstacles.push({ kind: 'box', x, z, hw: BLOCK_HALF, hd: BLOCK_HALF });
    placed++;
  }

  // Add instanced batches for trunks, leaves, and stones.
  addInstancedBatch(trunkDescriptors, group);
  addInstancedBatch(leafDescriptors, group);
  addInstancedBatch(stoneDescriptors, group);

  return { group, obstacles, spawn: { x: 0, z: 0 } };
}