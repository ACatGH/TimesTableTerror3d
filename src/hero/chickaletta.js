// Chickaletta: the small yellow chick hero (issue #24, milestone 3), built with
// the voxel model builder (src/engine/voxel.js) so she shares the block style
// of the rest of the world. Original design: a cheerful yellow chick with a
// cream belly, orange beak and legs, white eye cubes, a small orange crest,
// stubby wings and a short tail — cartoonish and never scary.
//
// Pair-scale convention: the heroes share one scale in voxels (1 cube = 1
// world unit) so they feel like a pair. CHICKALETTA_HEIGHT (5) matches
// RUBARB_HEIGHT (#25). Chickaletta faces -z (the direction she walks and the
// camera follows) with her feet at y = 0, so her group sits on the ground
// plane at the hero's position.

import { buildVoxelModel } from '../engine/voxel.js';

// The shared hero scale: 5 cubes tall, feet at y = 0. Rubarb (#25) matches
// this so the two heroes feel like a pair.
export const CHICKALETTA_HEIGHT = 5;

// Chickaletta's palette: a cheerful yellow for the body and head, a cream
// belly on the front side, orange beak, legs, crest and tail, white eyes.
const YELLOW = 0xffd23f;
const CREAM = 0xfff3c4;
const ORANGE = 0xff8c00;
const WHITE = 0xffffff;

/**
 * Build Chickaletta, the small yellow chick hero.
 *
 * Named parts for animation (issue #26): head (pivot at the neck), body,
 * wings (pivot at the shoulders), legs (pivot at the hips) and tail (pivot at
 * its base). CHICKALETTA_HEIGHT cubes tall, feet at y = 0, facing -z.
 *
 * @returns the voxel model from src/engine/voxel.js:
 *   { group, getPart, cubeCount, dispose }
 */
export function buildChickaletta() {
  return buildVoxelModel({
    parts: {
      // Chunky legs with forward-pointing toes; the pivot sits at the hips so
      // a walk cycle can swing both legs (issue #26).
      legs: {
        cubes: [
          { x: -1, y: 0, z: 0, color: ORANGE },
          { x: -1, y: 1, z: 0, color: ORANGE },
          { x: 1, y: 0, z: 0, color: ORANGE },
          { x: 1, y: 1, z: 0, color: ORANGE },
          { x: -1, y: 0, z: -1, color: ORANGE }, // left toe
          { x: 1, y: 0, z: -1, color: ORANGE }, // right toe
        ],
        pivot: { x: 0, y: 2, z: 0 },
      },
      // Upright torso: yellow back, cream belly on the front (-z) side.
      body: {
        cubes: [
          { x: -1, y: 2, z: 0, color: CREAM },
          { x: 0, y: 2, z: 0, color: CREAM },
          { x: 1, y: 2, z: 0, color: CREAM },
          { x: -1, y: 2, z: 1, color: YELLOW },
          { x: 0, y: 2, z: 1, color: YELLOW },
          { x: 1, y: 2, z: 1, color: YELLOW },
          { x: -1, y: 3, z: 0, color: CREAM },
          { x: 0, y: 3, z: 0, color: CREAM },
          { x: 1, y: 3, z: 0, color: CREAM },
          { x: -1, y: 3, z: 1, color: YELLOW },
          { x: 0, y: 3, z: 1, color: YELLOW },
          { x: 1, y: 3, z: 1, color: YELLOW },
        ],
      },
      // Big head: white eyes on the front corners with an orange beak
      // between them; the pivot sits at the neck so she can turn her head.
      head: {
        cubes: [
          { x: -1, y: 4, z: -1, color: WHITE }, // left eye
          { x: 0, y: 4, z: -1, color: ORANGE }, // beak
          { x: 1, y: 4, z: -1, color: WHITE }, // right eye
          { x: -1, y: 4, z: 0, color: YELLOW },
          { x: 0, y: 4, z: 0, color: YELLOW },
          { x: 1, y: 4, z: 0, color: YELLOW },
          { x: 0, y: 4, z: 1, color: ORANGE }, // crest tuft
        ],
        pivot: { x: 0, y: 4, z: 0.5 },
      },
      // Stubby wings on the body sides; the pivot sits at the shoulder line
      // so they can flap (issue #26).
      wings: {
        cubes: [
          { x: -2, y: 3, z: 0, color: YELLOW },
          { x: 2, y: 3, z: 0, color: YELLOW },
        ],
        pivot: { x: 0, y: 4, z: 0 },
      },
      // Short tail at hip height; the pivot sits at its base so it can wag.
      tail: {
        cubes: [
          { x: 0, y: 2, z: 2, color: YELLOW },
          { x: 0, y: 2, z: 3, color: ORANGE },
        ],
        pivot: { x: 0, y: 2.5, z: 1.5 },
      },
    },
  });
}
