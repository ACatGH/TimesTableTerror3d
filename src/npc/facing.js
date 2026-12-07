// NPC and boss facing (issue #87): villagers and the boss turn to face the
// hero when the hero is near.
//
// Pure math on top of the hero facing helpers, so it can be unit tested
// without Three.js. `group` only needs a rotation.y field.

import { yawForDirection, easeYaw } from '../hero/facing.js';

/** Distance (world units) within which an NPC or boss turns toward the hero. */
export const NPC_FACE_RANGE = 8;

/**
 * Turn an NPC group toward the hero for one frame. Does nothing when the hero
 * is farther than `range`, so the NPC keeps its last facing.
 *
 * @param {{ rotation: { y: number } }} group  the NPC or boss group
 * @param {{ x: number, z: number }} npcPos    the NPC's ground position
 * @param {{ x: number, z: number }} heroPos   the hero's ground position
 * @param {number} dt                          seconds since the last frame
 * @param {number} [range=NPC_FACE_RANGE]      turn only within this distance
 */
export function faceHero(group, npcPos, heroPos, dt, range = NPC_FACE_RANGE) {
  const dx = heroPos.x - npcPos.x;
  const dz = heroPos.z - npcPos.z;
  if (Math.hypot(dx, dz) > range) return;
  group.rotation.y = easeYaw(group.rotation.y, yawForDirection(dx, dz), dt);
}
