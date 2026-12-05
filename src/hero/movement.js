// Pure movement logic: no DOM or Three.js, so it can be unit tested.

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
 * Push a point out of circular obstacles so it stays HERO_RADIUS away from each.
 * obstacles: [{ x, z, r }]
 */
export function resolveObstacles(pos, obstacles, radius = HERO_RADIUS) {
  let { x, z } = pos;
  for (const o of obstacles) {
    const dx = x - o.x;
    const dz = z - o.z;
    const min = o.r + radius;
    const d2 = dx * dx + dz * dz;
    if (d2 < min * min) {
      const d = Math.sqrt(d2) || 1e-6;
      x = o.x + (dx / d) * min;
      z = o.z + (dz / d) * min;
    }
  }
  return { x, z };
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
