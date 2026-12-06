// Third-person follow camera (Milestone 2, issue #18).
//
// The camera hovers behind and above the hero and eases toward its target
// instead of snapping, and it pulls in when an obstacle sits between it and
// the hero so trees never hide the hero. Pure math with no Three.js or DOM,
// so it is easy to unit test: obstacles are the same plain shapes used by
// src/world/collision.js (tree-trunk circles and block boxes) and are
// treated as vertical columns for the line of sight.

// Offset behind (+z; the hero faces -z) and above the hero, tuned so the
// hero reads clearly on a 13-inch 16:9 screen at the renderer's 60° fov.
export const DEFAULT_FOLLOW_OFFSET = { x: 0, y: 4, z: 8 };
export const DEFAULT_LOOK_HEIGHT = 1;
export const SMOOTHING = 6; // exponential easing rate, per second
export const MIN_DISTANCE = 3; // never closer than this to the hero
export const MARGIN = 0.25; // clearance kept in front of a blocking obstacle

/**
 * Distance along a 2D ray (origin ox/oz, unit direction ux/uz) to the first
 * surface of the obstacle, or null when the ray misses it. Circles are
 * { x, z, r }; boxes are { kind: 'box', x, z, hw, hd } (axis-aligned).
 */
export function rayHitDistance(ox, oz, ux, uz, obstacle) {
  if (obstacle.kind === 'box') {
    let tMin = -Infinity;
    let tMax = Infinity;
    const slabs = [
      [ox, ux, obstacle.x - obstacle.hw, obstacle.x + obstacle.hw],
      [oz, uz, obstacle.z - obstacle.hd, obstacle.z + obstacle.hd],
    ];
    for (const [origin, dir, min, max] of slabs) {
      if (Math.abs(dir) < 1e-9) {
        if (origin < min || origin > max) return null; // parallel and outside
        continue;
      }
      let t1 = (min - origin) / dir;
      let t2 = (max - origin) / dir;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMax < tMin) return null; // slab miss
    }
    return tMax < 0 ? null : Math.max(tMin, 0);
  }
  // Circle (the default): solve |oc + t*d|^2 = r^2 for the entry point.
  const cx = ox - obstacle.x;
  const cz = oz - obstacle.z;
  const c = cx * cx + cz * cz - obstacle.r * obstacle.r;
  if (c < 0) return 0; // origin inside the circle: no meaningful pull-in
  const b = 2 * (cx * ux + cz * uz);
  const disc = b * b - 4 * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / 2;
  return t < 0 ? null : t;
}

/** True when the point sits inside an obstacle's footprint (for the view test). */
function isInside(pos, o) {
  if (o.kind === 'box') {
    return Math.abs(pos.x - o.x) < o.hw && Math.abs(pos.z - o.z) < o.hd;
  }
  const dx = pos.x - o.x;
  const dz = pos.z - o.z;
  return dx * dx + dz * dz < o.r * o.r;
}

/**
 * Pull the camera position in along the hero→camera ray so it stops just
 * short of the nearest blocking obstacle (minus the clearance margin), and
 * never comes closer to the hero than minDistance. Mutates pos in place.
 */
function pullIn(hero, pos, obstacles, minDistance, margin) {
  const dx = pos.x - hero.x;
  const dz = pos.z - hero.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-6) return; // straight above the hero: nothing to pull in
  const ux = dx / dist;
  const uz = dz / dist;
  let limit = dist;
  for (const o of obstacles) {
    const t = rayHitDistance(hero.x, hero.z, ux, uz, o);
    if (t !== null && t - margin < limit) limit = t - margin;
  }
  if (limit < dist) {
    let d = Math.max(limit, minDistance);
    // The min-distance floor must never put the camera inside an obstacle:
    // when it would, stay just short of the nearest blocking surface, which
    // is in front of every obstacle along the ray.
    const candidate = { x: hero.x + ux * d, z: hero.z + uz * d };
    if (obstacles.some((o) => isInside(candidate, o))) d = limit;
    pos.x = hero.x + ux * d;
    pos.z = hero.z + uz * d;
  }
}

/**
 * Create the follow camera. hero: { x, z } ground position, read fresh on
 * every update (mutating it in place is the intended way to move the hero).
 * obstacles: plain shapes from src/world/collision.js. Returns
 * { position, update(dt), snap() }; position is a plain { x, y, z } that is
 * updated in place, and the inputs are never mutated.
 */
export function createFollowCamera({
  hero,
  obstacles = [],
  offset = DEFAULT_FOLLOW_OFFSET,
  smoothing = SMOOTHING,
  minDistance = MIN_DISTANCE,
  margin = MARGIN,
} = {}) {
  const position = { x: hero.x + offset.x, y: offset.y, z: hero.z + offset.z };

  function update(dt) {
    if (!(dt > 0)) return position;
    // Frame-rate independent exponential easing toward hero + offset.
    const k = 1 - Math.exp(-smoothing * dt);
    position.x += (hero.x + offset.x - position.x) * k;
    position.y += (offset.y - position.y) * k;
    position.z += (hero.z + offset.z - position.z) * k;
    pullIn(hero, position, obstacles, minDistance, margin);
    return position;
  }

  function snap() {
    position.x = hero.x + offset.x;
    position.y = offset.y;
    position.z = hero.z + offset.z;
    pullIn(hero, position, obstacles, minDistance, margin);
    return position;
  }

  return { position, update, snap };
}