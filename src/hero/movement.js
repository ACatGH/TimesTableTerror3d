// Pure movement logic: no DOM or Three.js, so it can be unit tested.

import { resolveObstacles as resolveGroundObstacles } from '../world/collision.js';

export const WORLD_HALF_SIZE = 30;
export const HERO_RADIUS = 0.5;
export const WALK_SPEED = 6; // world units per second

/**
 * Turn a 2D input (x: right, y: forward) into a normalised direction.
 * Diagonal input is not faster than straight input.
 */
export function normaliseInput(x, y) {
  const len = Math.hypot(x, y);
  if (len < 1e-6) return { x: 0, y: 0 };
  const scale = Math.min(1, len); // keep analogue joystick magnitude below 1
  return { x: (x / len) * scale, y: (y / len) * scale };
}

/**
 * Push a point out of the world's obstacles so it stays HERO_RADIUS away from
 * each. The shapes (tree-trunk circles and block boxes) and the resolution
 * math live in src/world/collision.js; this keeps the hero-radius default.
 * obstacles: [{ x, z, r }] circles or [{ kind: 'box', x, z, hw, hd }] boxes
 */
export function resolveObstacles(pos, obstacles, radius = HERO_RADIUS) {
  return resolveGroundObstacles(pos, obstacles, radius);
}

/** Clamp a point inside the square world. */
export function clampToWorld(pos, half = WORLD_HALF_SIZE) {
  const lim = half - HERO_RADIUS;
  return {
    x: Math.min(lim, Math.max(-lim, pos.x)),
    z: Math.min(lim, Math.max(-lim, pos.z)),
  };
}

/**
 * Advance the hero by one frame.
 * state: { x, z }, input: { x, y } (y positive = forward / -z in the world)
 * Returns a new state object; does not mutate the input.
 */
export function stepHero(state, input, dt, obstacles = []) {
  const dir = normaliseInput(input.x, input.y);
  const moved = {
    x: state.x + dir.x * WALK_SPEED * dt,
    z: state.z - dir.y * WALK_SPEED * dt,
  };
  return clampToWorld(resolveObstacles(moved, obstacles));
}
