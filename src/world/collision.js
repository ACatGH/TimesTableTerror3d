// Ground-plane collision (Milestone 2, issue #17).
//
// Obstacles are simple shapes on the ground plane, resolved by pushing the
// point out along the shortest escape direction. Pure math with no Three.js
// or DOM, so it is easy to unit test. Push-out keeps whatever component of
// the motion runs along an obstacle, so walking into one at an angle slides
// instead of stopping dead.
//
// Obstacle shapes (one plain object per obstacle):
//   tree trunk (circle): { x, z, r }                        (kind defaults to 'circle')
//   block obstacle:      { kind: 'box', x, z, hw, hd }      axis-aligned half-extents

/**
 * Push a point out of every obstacle so it stays `radius` away from each.
 * Resolves obstacles in order, in one pass, and returns a new { x, z };
 * the inputs are not mutated.
 */
export function resolveObstacles(pos, obstacles, radius) {
  let { x, z } = pos;
  for (const o of obstacles) {
    if (o.kind === 'box') {
      // Expand the box by the radius, then leave through the nearest face so
      // the motion along the other axis survives (sliding along walls).
      const minX = o.x - o.hw - radius;
      const maxX = o.x + o.hw + radius;
      const minZ = o.z - o.hd - radius;
      const maxZ = o.z + o.hd + radius;
      if (x > minX && x < maxX && z > minZ && z < maxZ) {
        const outLeft = x - minX;
        const outRight = maxX - x;
        const outNear = z - minZ;
        const outFar = maxZ - z;
        const minOut = Math.min(outLeft, outRight, outNear, outFar);
        if (minOut === outLeft) x = minX;
        else if (minOut === outRight) x = maxX;
        else if (minOut === outNear) z = minZ;
        else z = maxZ;
      }
    } else {
      // Circle (the default): push radially out to the contact distance. The
      // tangential component of the motion is untouched, so the hero slides
      // around trunks.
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
  }
  return { x, z };
}
