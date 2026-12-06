// Rubarb: the small red T-Rex hero (issue #25, milestone 3), built with the
// voxel model builder (src/engine/voxel.js) so he shares the block style of
// the rest of the world. Original design: chunky legs with forward-pointing
// toes, an upright torso with a lighter belly, a big head with a jaw and
// eyes, tiny stubby arms and a short tail — cartoonish and never scary.
//
// Pair-scale convention: the heroes share one scale in voxels (1 cube = 1
// world unit) so they feel like a pair. RUBARB_HEIGHT (5) is the exported
// reference; Chickaletta (issue #24) should match it. Rubarb faces -z (the
// direction he walks and the camera follows) with his feet at y = 0, so his
// group sits on the ground plane at the hero's position.

import { buildVoxelModel } from '../engine/voxel.js';

// The shared hero scale: 5 cubes tall, feet at y = 0. Chickaletta (#24)
// matches this so the two heroes feel like a pair.
export const RUBARB_HEIGHT = 5;

// Rubarb's palette: a cheerful red for the body, head and arms, a darker red
// for the legs and tail tip, a lighter red belly and white eyes.
const RED = 0xe63946;
const DARK_RED = 0xc1121f;
const BELLY = 0xf28482;
const WHITE = 0xffffff;

/**
 * Build Rubarb, the small red T-Rex hero.
 *
 * Named parts for animation (issue #26): head (pivot at the neck), body,
 * arms (pivot at the shoulders), legs (pivot at the hips) and tail (pivot at
 * its base). RUBARB_HEIGHT cubes tall, feet at y = 0, facing -z.
 *
 * @returns the voxel model from src/engine/voxel.js:
 *   { group, getPart, cubeCount, dispose }
 */
export function buildRubarb() {
  return buildVoxelModel({
    parts: {
      // Chunky legs with forward-pointing toes; the pivot sits at the hips so
      // a walk cycle can swing both legs (issue #26).
      legs: {
        cubes: [
          { x: -1, y: 0, z: 0, color: DARK_RED },
          { x: -1, y: 1, z: 0, color: DARK_RED },
          { x: 1, y: 0, z: 0, color: DARK_RED },
          { x: 1, y: 1, z: 0, color: DARK_RED },
          { x: -1, y: 0, z: -1, color: DARK_RED }, // left toe
          { x: 1, y: 0, z: -1, color: DARK_RED }, // right toe
        ],
        pivot: { x: 0, y: 2, z: 0 },
      },
      // Upright torso: red back, lighter belly on the front (-z) side.
      body: {
        cubes: [
          { x: -1, y: 2, z: 0, color: BELLY },
          { x: 0, y: 2, z: 0, color: BELLY },
          { x: 1, y: 2, z: 0, color: BELLY },
          { x: -1, y: 2, z: 1, color: RED },
          { x: 0, y: 2, z: 1, color: RED },
          { x: 1, y: 2, z: 1, color: RED },
          { x: -1, y: 3, z: 0, color: BELLY },
          { x: 0, y: 3, z: 0, color: BELLY },
          { x: 1, y: 3, z: 0, color: BELLY },
          { x: -1, y: 3, z: 1, color: RED },
          { x: 0, y: 3, z: 1, color: RED },
          { x: 1, y: 3, z: 1, color: RED },
        ],
      },
      // Big head: white eyes on the front corners with a darker red jaw
      // between them; the pivot sits at the neck so he can turn his head.
      head: {
        cubes: [
          { x: -1, y: 4, z: -1, color: WHITE }, // left eye
          { x: 0, y: 4, z: -1, color: DARK_RED }, // jaw
          { x: 1, y: 4, z: -1, color: WHITE }, // right eye
          { x: -1, y: 4, z: 0, color: RED },
          { x: 0, y: 4, z: 0, color: RED },
          { x: 1, y: 4, z: 0, color: RED },
        ],
        pivot: { x: 0, y: 4, z: 0.5 },
      },
      // Tiny stubby arms on the chest; the pivot sits at the shoulder line so
      // they can swing (issue #26).
      arms: {
        cubes: [
          { x: -2, y: 3, z: 0, color: RED },
          { x: 2, y: 3, z: 0, color: RED },
        ],
        pivot: { x: 0, y: 4, z: 0 },
      },
      // Short tail at hip height; the pivot sits at its base so it can wag.
      tail: {
        cubes: [
          { x: 0, y: 2, z: 2, color: RED },
          { x: 0, y: 2, z: 3, color: DARK_RED },
        ],
        pivot: { x: 0, y: 2.5, z: 1.5 },
      },
    },
  });
}