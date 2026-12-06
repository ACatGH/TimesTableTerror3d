// Villager NPC model (Milestone 6, issue #43).
//
// A block-style friendly villager built with the voxel model builder
// (src/engine/voxel.js). Original design: a cheerful, round-ish villager
// with a warm colour palette — not a copy of any existing character. Named
// parts for animation: head, body, legs, arms.
//
// The villager is 5 cubes tall (same as the heroes) so the world feels
// consistent. Faces -z (toward the player) with feet at y = 0.
//
// Pure module: no DOM, no audio.

import { buildVoxelModel } from '../engine/voxel.js';

// The villager is 5 cubes tall — same as the heroes, so the world feels
// consistent.
export const VILLAGER_HEIGHT = 5;

// Palette: warm, friendly colours for a cheerful villager.
const SKIN = 0xffdbac;
const SHIRT = 0x4a90d9;
const PANTS = 0x6b4423;
const HAIR = 0x8b5a2b;
const EYE_WHITE = 0xffffff;
const EYE_PUPIL = 0x222222;
const SHOE = 0x444444;

/**
 * Build the villager NPC: a friendly block-style character.
 *
 * Named parts for animation: head (pivot at neck), body, legs (pivot at
 * hips), arms (pivot at shoulders). VILLAGER_HEIGHT cubes tall, feet at
 * y = 0, facing -z.
 *
 * @returns the voxel model from src/engine/voxel.js:
 *   { group, getPart, cubeCount, dispose }
 */
export function buildVillager() {
  return buildVoxelModel({
    parts: {
      // Chunky legs with shoes; pivot at the hips so a walk cycle can swing
      // both legs.
      legs: {
        cubes: [
          { x: -1, y: 0, z: 0, color: SHOE }, // left shoe
          { x: -1, y: 1, z: 0, color: PANTS }, // left leg
          { x: 1, y: 0, z: 0, color: SHOE }, // right shoe
          { x: 1, y: 1, z: 0, color: PANTS }, // right leg
          { x: -1, y: 0, z: -1, color: SHOE }, // left shoe front
          { x: 1, y: 0, z: -1, color: SHOE }, // right shoe front
        ],
        pivot: { x: 0, y: 2, z: 0 },
      },
      // Torso: shirt-coloured body, 3 wide x 2 tall x 2 deep.
      body: {
        cubes: [
          { x: -1, y: 2, z: 0, color: SHIRT },
          { x: 0, y: 2, z: 0, color: SHIRT },
          { x: 1, y: 2, z: 0, color: SHIRT },
          { x: -1, y: 2, z: 1, color: SHIRT },
          { x: 0, y: 2, z: 1, color: SHIRT },
          { x: 1, y: 2, z: 1, color: SHIRT },
          { x: -1, y: 3, z: 0, color: SHIRT },
          { x: 0, y: 3, z: 0, color: SHIRT },
          { x: 1, y: 3, z: 0, color: SHIRT },
          { x: -1, y: 3, z: 1, color: SHIRT },
          { x: 0, y: 3, z: 1, color: SHIRT },
          { x: 1, y: 3, z: 1, color: SHIRT },
        ],
      },
      // Head: skin-coloured with white eyes, black pupils, and hair on top.
      // Pivot at the neck so the head can turn.
      head: {
        cubes: [
          // Eyes row (front face, z = -1)
          { x: -1, y: 4, z: -1, color: EYE_WHITE }, // left eye white
          { x: 0, y: 4, z: -1, color: SKIN }, // nose area
          { x: 1, y: 4, z: -1, color: EYE_WHITE }, // right eye white
          // Pupils (small dark cubes in front of the whites)
          { x: -1, y: 4, z: -1.3, color: EYE_PUPIL }, // left pupil
          { x: 1, y: 4, z: -1.3, color: EYE_PUPIL }, // right pupil
          // Head body
          { x: -1, y: 4, z: 0, color: SKIN },
          { x: 0, y: 4, z: 0, color: SKIN },
          { x: 1, y: 4, z: 0, color: SKIN },
          // Hair on top
          { x: -1, y: 5, z: 0, color: HAIR },
          { x: 0, y: 5, z: 0, color: HAIR },
          { x: 1, y: 5, z: 0, color: HAIR },
        ],
        pivot: { x: 0, y: 4, z: 0.5 },
      },
      // Stubby arms; pivot at the shoulder line so they can swing.
      arms: {
        cubes: [
          { x: -2, y: 3, z: 0, color: SHIRT }, // left arm
          { x: 2, y: 3, z: 0, color: SHIRT }, // right arm
          { x: -2, y: 2, z: 0, color: SKIN }, // left hand
          { x: 2, y: 2, z: 0, color: SKIN }, // right hand
        ],
        pivot: { x: 0, y: 4, z: 0 },
      },
    },
  });
}