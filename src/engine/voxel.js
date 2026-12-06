// Voxel model builder (issue #23, milestone 3): turns a small cube-grid
// description into a merged Three.js mesh, so heroes, bosses and villagers
// all share the same block style.
//
// Two input forms:
//   1. A plain cube list:   { cubes: [{ x, y, z, color }, ...] }
//   2. Named parts:         { parts: { head: ..., body: ... } }
//      where each part is a cube list, { cubes, pivot? } or
//      { grid: { palette, layers }, pivot? }.
//
// Every part is merged into ONE BufferGeometry with per-vertex colours, so a
// model costs one mesh per named part (not one per cube) and animation code
// can find and move a part by name: getPart("head").rotation.y += 0.2.
//
// Grid coordinates: x and z are cube centres, y is the BOTTOM of the cube
// (a cube at y = 0 sits on the ground plane), matching the block helper in
// src/world/level.js. Colours accept anything THREE.Color accepts, e.g.
// 0xffd23f, "#ffd23f" or "gold".

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Characters that always mean "empty cell" in a layered grid, so palettes
// only need to list the colours that are actually used.
const EMPTY_CHARS = new Set(['.', ' ']);

/** Throw unless every of x, y, z is a finite number. */
function requireFiniteCoords(coords, where) {
  for (const axis of ['x', 'y', 'z']) {
    if (!Number.isFinite(coords[axis])) {
      throw new Error(`${where}: cube ${axis} must be a finite number, got ${coords[axis]}`);
    }
  }
}

/** Turn one cube-list entry into a validated cube. */
function toCube(cube, where) {
  if (!cube || typeof cube !== 'object') {
    throw new Error(`${where}: cubes must be { x, y, z, color } objects`);
  }
  requireFiniteCoords(cube, where);
  if (cube.color === undefined || cube.color === null) {
    throw new Error(`${where}: every cube needs a color`);
  }
  return { x: cube.x, y: cube.y, z: cube.z, color: cube.color };
}

/**
 * Expand a layered grid into cubes. `layers` is an array of y-layers (bottom
 * to top); each layer is an array of row strings seen from above (row index
 * = z, character index = x). Every character must be a key of `palette`
 * (mapped to a colour) or one of the empty characters "." and " "; a palette
 * value of null/undefined is an explicit empty cell.
 */
function gridToCubes(grid, where) {
  if (!grid || typeof grid !== 'object') {
    throw new Error(`${where}: grid must be { palette, layers }`);
  }
  const { palette, layers } = grid;
  if (!palette || typeof palette !== 'object') {
    throw new Error(`${where}: grid needs a palette mapping characters to colours`);
  }
  if (!Array.isArray(layers) || layers.length === 0) {
    throw new Error(`${where}: grid needs at least one layer`);
  }
  const cubes = [];
  layers.forEach((layer, y) => {
    if (!Array.isArray(layer)) {
      throw new Error(`${where}: layer ${y} must be an array of row strings`);
    }
    layer.forEach((row, z) => {
      if (typeof row !== 'string') {
        throw new Error(`${where}: layer ${y}, row ${z} must be a string`);
      }
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (EMPTY_CHARS.has(ch)) continue;
        if (!Object.hasOwn(palette, ch)) {
          throw new Error(
            `${where}: grid character '${ch}' at layer ${y}, row ${z}, column ${x} ` +
              `is not in the palette`,
          );
        }
        const color = palette[ch];
        if (color === null || color === undefined) continue; // explicit empty cell
        cubes.push({ x, y, z, color });
      }
    });
  });
  if (cubes.length === 0) {
    throw new Error(`${where}: grid has no cubes`);
  }
  return cubes;
}

/** Normalise one part definition to { cubes, pivot? }. */
function normalizePart(part, name) {
  const where = `part "${name}"`;
  if (Array.isArray(part)) {
    return { cubes: part.map((cube) => toCube(cube, where)) };
  }
  if (!part || typeof part !== 'object') {
    throw new Error(
      `${where}: must be a cube list, { cubes, pivot? } or { grid, pivot? }`,
    );
  }
  if (part.grid !== undefined) {
    if (part.cubes !== undefined) {
      throw new Error(`${where}: give either cubes or grid, not both`);
    }
    return { cubes: gridToCubes(part.grid, where), pivot: part.pivot };
  }
  if (part.cubes !== undefined) {
    if (!Array.isArray(part.cubes)) {
      throw new Error(`${where}: cubes must be an array`);
    }
    return { cubes: part.cubes.map((cube) => toCube(cube, where)), pivot: part.pivot };
  }
  throw new Error(`${where}: needs cubes or grid`);
}

/** Validate an optional pivot, defaulting to the part's bottom-centre. */
function resolvePivot(cubes, pivot, where) {
  if (pivot !== undefined) {
    if (!pivot || typeof pivot !== 'object') {
      throw new Error(`${where}: pivot must be { x, y, z }`);
    }
    requireFiniteCoords(pivot, where);
    return { x: pivot.x, y: pivot.y, z: pivot.z };
  }
  // Default: bottom-centre of the part's bounding box — a joint-friendly
  // pivot (the neck of a head, the feet of a leg pair).
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let minY = Infinity;
  for (const cube of cubes) {
    minX = Math.min(minX, cube.x);
    maxX = Math.max(maxX, cube.x);
    minZ = Math.min(minZ, cube.z);
    maxZ = Math.max(maxZ, cube.z);
    minY = Math.min(minY, cube.y);
  }
  return { x: (minX + maxX) / 2, y: minY, z: (minZ + maxZ) / 2 };
}

/** Merge one part's cubes into a single indexed BufferGeometry. */
function mergeCubes(cubes) {
  const geometries = cubes.map((cube) => {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const color = new THREE.Color(cube.color);
    const count = geometry.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    // y is the bottom of the cube, so lift it by half a cube.
    geometry.translate(cube.x, cube.y + 0.5, cube.z);
    return geometry;
  });
  const merged = mergeGeometries(geometries);
  for (const geometry of geometries) geometry.dispose();
  return merged;
}

/**
 * Build a voxel model from a cube list or a set of named parts.
 *
 * @param {object} description
 * @param {Array<{x:number,y:number,z:number,color:*}>} [description.cubes]
 *   plain cube list: the model is then exactly one mesh with no named parts
 * @param {Object<string, *)} [description.parts] named parts (head, body,
 *   legs, wings, tail, ...); each part is a cube list, `{ cubes, pivot? }`
 *   or `{ grid: { palette, layers }, pivot? }`. `pivot` is the point parts
 *   rotate around, in grid coordinates; it defaults to the part's
 *   bottom-centre.
 * @returns {{
 *   group: THREE.Group,
 *   getPart: (name: string) => THREE.Mesh,
 *   cubeCount: number,
 *   dispose: () => void,
 * }} the model: `group` holds one mesh per named part (one mesh total for a
 *   plain cube list), `getPart(name)` finds a part by name, `cubeCount` is
 *   the total number of cubes and `dispose()` frees the GPU resources.
 * @throws {Error} on an empty or malformed description, an unknown palette
 *   character, non-finite coordinates or a cube without a colour.
 */
export function buildVoxelModel(description) {
  if (!description || typeof description !== 'object' || Array.isArray(description)) {
    throw new Error('buildVoxelModel: description must be { cubes } or { parts }');
  }
  const { cubes, parts } = description;
  if (cubes !== undefined && parts !== undefined) {
    throw new Error('buildVoxelModel: give either cubes or parts, not both');
  }

  // One material for the whole model; every cube's colour lives in the
  // merged geometry's vertex-colour attribute.
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const group = new THREE.Group();
  const partMeshes = new Map();
  let cubeCount = 0;

  const addPart = (name, cubesForPart, pivot) => {
    if (cubesForPart.length === 0) {
      throw new Error(
        parts === undefined ? 'buildVoxelModel: cubes must not be empty' : `part "${name}": has no cubes`,
      );
    }
    const resolvedPivot = resolvePivot(cubesForPart, pivot, `part "${name}"`);
    const geometry = mergeCubes(cubesForPart);
    // Shift the geometry so the pivot sits at the mesh origin, then place
    // the mesh at the pivot: rotating the mesh rotates the part around it.
    geometry.translate(-resolvedPivot.x, -resolvedPivot.y, -resolvedPivot.z);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(resolvedPivot.x, resolvedPivot.y, resolvedPivot.z);
    group.add(mesh);
    partMeshes.set(name, mesh);
    cubeCount += cubesForPart.length;
  };

  if (parts !== undefined) {
    if (!parts || typeof parts !== 'object' || Array.isArray(parts)) {
      throw new Error('buildVoxelModel: parts must be an object of named parts');
    }
    const entries = Object.entries(parts);
    if (entries.length === 0) {
      throw new Error('buildVoxelModel: parts must not be empty');
    }
    for (const [name, part] of entries) {
      const normalized = normalizePart(part, name);
      addPart(name, normalized.cubes, normalized.pivot);
    }
  } else if (cubes !== undefined) {
    if (!Array.isArray(cubes)) {
      throw new Error('buildVoxelModel: cubes must be an array');
    }
    // Plain cube list: one unnamed mesh, no named parts.
    addPart('', cubes.map((cube) => toCube(cube, 'buildVoxelModel')), undefined);
  } else {
    throw new Error('buildVoxelModel: description needs cubes or parts');
  }

  /**
   * Find a named part ("head", "body", ...) by name.
   * @param {string} name
   * @returns {THREE.Mesh} the part's mesh; move or rotate it to animate.
   * @throws {Error} if the model has no part with that name.
   */
  const getPart = (name) => {
    const mesh = partMeshes.get(name);
    if (!mesh) {
      const known = [...partMeshes.keys()].filter((key) => key !== '');
      throw new Error(
        known.length === 0
          ? `buildVoxelModel: this model has no named parts (ask for group.children[0] instead)`
          : `unknown part "${name}"; known parts: ${known.join(', ')}`,
      );
    }
    return mesh;
  };

  /** Free the merged geometries and the shared material. */
  const dispose = () => {
    for (const mesh of group.children) mesh.geometry.dispose();
    material.dispose();
  };

  return { group, getPart, cubeCount, dispose };
}