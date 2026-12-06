// Meadow Boss model (Milestone 5, issue #40).
//
// A block-style cartoon "bonk" boss built with the voxel model builder
// (src/engine/voxel.js). Original design: a grumpy thorny bush creature —
// chunky, cartoonish, no gore or scary elements. Named parts for animation:
// head, body, arms, legs.
//
// The boss is taller than the heroes (who are 5 cubes tall) to feel imposing
// but still blocky and fun. Faces -z (toward the player) with feet at y = 0.
//
// Pure module: no DOM, no audio.

import { buildVoxelModel } from '../engine/voxel.js';

// The boss is 7 cubes tall — taller than the heroes (5) but still in the
// same voxel scale so the world feels consistent.
export const MEADOW_BOSS_HEIGHT = 7;

// Palette: earthy greens and browns for a thorny bush creature.
// No red, no blood, no scary colours — just cheerful meadow tones.
const DARK_GREEN = 0x2d6a4f;
const GREEN = 0x40916c;
const LIGHT_GREEN = 0x52b788;
const BROWN = 0x8b5a2b;
const DARK_BROWN = 0x6b4423;
const WHITE = 0xffffff;
const BLACK = 0x222222;

/**
 * Build the meadow boss: a grumpy thorny bush creature.
 *
 * Named parts for animation: head (pivot at neck), body, arms (pivot at
 * shoulders), legs (pivot at hips). MEADOW_BOSS_HEIGHT cubes tall, feet at
 * y = 0, facing -z.
 *
 * @returns the voxel model from src/engine/voxel.js:
 *   { group, getPart, cubeCount, dispose }
 */
export function buildMeadowBoss() {
  return buildVoxelModel({
    parts: {
      // Chunky legs with wide feet; pivot at the hips so a walk cycle can
      // swing both legs.
      legs: {
        cubes: [
          { x: -1, y: 0, z: 0, color: DARK_BROWN },
          { x: -1, y: 1, z: 0, color: DARK_BROWN },
          { x: 1, y: 0, z: 0, color: DARK_BROWN },
          { x: 1, y: 1, z: 0, color: DARK_BROWN },
          { x: -1, y: 0, z: -1, color: DARK_BROWN }, // left foot
          { x: 1, y: 0, z: -1, color: DARK_BROWN }, // right foot
        ],
        pivot: { x: 0, y: 2, z: 0 },
      },
      // Wide torso: dark green back, lighter green belly on the front (-z)
      // side. Thorns (small brown cubes) on the sides for the "thorny bush"
      // look.
      body: {
        cubes: [
          // Main body block (3 wide x 3 tall x 2 deep)
          { x: -1, y: 2, z: 0, color: LIGHT_GREEN },
          { x: 0, y: 2, z: 0, color: LIGHT_GREEN },
          { x: 1, y: 2, z: 0, color: LIGHT_GREEN },
          { x: -1, y: 2, z: 1, color: DARK_GREEN },
          { x: 0, y: 2, z: 1, color: DARK_GREEN },
          { x: 1, y: 2, z: 1, color: DARK_GREEN },
          { x: -1, y: 3, z: 0, color: LIGHT_GREEN },
          { x: 0, y: 3, z: 0, color: LIGHT_GREEN },
          { x: 1, y: 3, z: 0, color: LIGHT_GREEN },
          { x: -1, y: 3, z: 1, color: DARK_GREEN },
          { x: 0, y: 3, z: 1, color: DARK_GREEN },
          { x: 1, y: 3, z: 1, color: DARK_GREEN },
          { x: -1, y: 4, z: 0, color: LIGHT_GREEN },
          { x: 0, y: 4, z: 0, color: LIGHT_GREEN },
          { x: 1, y: 4, z: 0, color: LIGHT_GREEN },
          { x: -1, y: 4, z: 1, color: DARK_GREEN },
          { x: 0, y: 4, z: 1, color: DARK_GREEN },
          { x: 1, y: 4, z: 1, color: DARK_GREEN },
          // Thorns on the sides (brown cubes sticking out)
          { x: -2, y: 3, z: 0.5, color: BROWN },
          { x: 2, y: 3, z: 0.5, color: BROWN },
          { x: -2, y: 4, z: 0.5, color: BROWN },
          { x: 2, y: 4, z: 0.5, color: BROWN },
        ],
      },
      // Big head: white eyes with black pupils, a frown (dark brown mouth),
      // and thorny tufts on top. Pivot at the neck so the head can turn.
      head: {
        cubes: [
          // Eyes row (front face, z = -1)
          { x: -1, y: 5, z: -1, color: WHITE }, // left eye white
          { x: 0, y: 5, z: -1, color: DARK_BROWN }, // frown/mouth
          { x: 1, y: 5, z: -1, color: WHITE }, // right eye white
          // Pupils (small dark cubes in front of the whites)
          { x: -1, y: 5, z: -1.3, color: BLACK }, // left pupil
          { x: 1, y: 5, z: -1.3, color: BLACK }, // right pupil
          // Head body
          { x: -1, y: 5, z: 0, color: GREEN },
          { x: 0, y: 5, z: 0, color: GREEN },
          { x: 1, y: 5, z: 0, color: GREEN },
          // Thorny tufts on top
          { x: -1, y: 6, z: 0, color: BROWN },
          { x: 0, y: 6, z: 0, color: BROWN },
          { x: 1, y: 6, z: 0, color: BROWN },
          { x: 0, y: 7, z: 0, color: DARK_BROWN }, // tallest thorn
        ],
        pivot: { x: 0, y: 5, z: 0.5 },
      },
      // Stubby arms with thorny hands; pivot at the shoulder line so they
      // can swing.
      arms: {
        cubes: [
          { x: -2, y: 4, z: 0, color: GREEN },
          { x: 2, y: 4, z: 0, color: GREEN },
          { x: -3, y: 4, z: 0, color: BROWN }, // left thorny hand
          { x: 3, y: 4, z: 0, color: BROWN }, // right thorny hand
        ],
        pivot: { x: 0, y: 5, z: 0 },
      },
    },
  });
}