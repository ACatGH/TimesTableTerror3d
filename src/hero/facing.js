// Hero facing (issue #86): turn the hero to face its movement direction.
//
// Pure math with no Three.js or DOM, so it can be unit tested. The hero models
// face -z at rotation.y = 0 (see src/hero/chickaletta.js and rubarb.js).

const TWO_PI = Math.PI * 2;

// How fast the hero turns, as an exponential ease rate (per second).
export const TURN_RATE = 12;

/**
 * Yaw (rotation.y) that makes the hero face a world direction.
 * dx: world x (right), dz: world z (back toward the camera).
 */
export function yawForDirection(dx, dz) {
  return Math.atan2(-dx, -dz);
}

/**
 * Yaw for a 2D input (x: right, y: forward), or null when the player is not
 * pushing a direction. Forward input (y > 0) moves toward -z.
 */
export function yawForInput(input) {
  if (Math.hypot(input.x, input.y) < 1e-6) return null;
  return yawForDirection(input.x, -input.y);
}

/**
 * Ease `current` toward `target` along the shortest arc, frame-rate independent.
 * Both angles are in radians. Returns a new angle.
 */
export function easeYaw(current, target, dt, rate = TURN_RATE) {
  let diff = (target - current) % TWO_PI;
  if (diff > Math.PI) diff -= TWO_PI;
  if (diff < -Math.PI) diff += TWO_PI;
  return current + diff * (1 - Math.exp(-rate * dt));
}

/**
 * Turn a hero group toward its input each frame. Holds the last facing when
 * there is no input. `group` only needs a rotation.y field, so tests can pass
 * a plain object.
 */
export function createHeroFacing(group) {
  return {
    update(input, dt) {
      const target = yawForInput(input);
      if (target !== null) group.rotation.y = easeYaw(group.rotation.y, target, dt);
    },
  };
}
