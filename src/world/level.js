import * as THREE from 'three';
import { WORLD_HALF_SIZE } from '../game/movement.js';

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
 * Build the World 1 meadow: flat grass, a dirt path, and trees.
 * Returns the group plus obstacle circles used for collisions.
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
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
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

  return { group, obstacles, spawn: { x: 0, z: 0 } };
}
