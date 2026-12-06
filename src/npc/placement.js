// Villager placement in the meadow (Milestone 6, issues #43, #44).
//
// Places the villager model in the scene and creates a proximity trigger
// around it. Pure module: no DOM, no audio.

import { buildVillager } from './model.js';
import { createProximityTrigger } from './proximity.js';

// Default proximity range for a villager trigger.
const DEFAULT_RANGE = 3;

/**
 * Place a villager in the scene at the given position.
 *
 * Builds the villager model, adds it to the scene, and creates a proximity
 * trigger around it.
 *
 * @param {THREE.Group} scene  the Three.js scene to add the villager to
 * @param {object} options
 * @param {number} options.x  the villager's x position
 * @param {number} options.z  the villager's z position
 * @param {number} [options.range=3]  the proximity trigger radius
 * @param {Function} [options.onEnter]  callback when the hero enters range
 * @param {Function} [options.onComplete]  callback when all challenge questions are answered
 * @returns {{
 *   model: object,
 *   trigger: object,
 * }} the built villager model and its proximity trigger
 */
export function placeVillager(scene, { x, z, range = DEFAULT_RANGE, onEnter, onComplete }) {
  const model = buildVillager();
  model.group.position.set(x, 0, z);
  scene.add(model.group);

  const trigger = createProximityTrigger({ x, z, range, onEnter, onComplete });

  return { model, trigger };
}