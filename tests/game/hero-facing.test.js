// Issue #86: the hero turns to face its movement direction and keeps the last
// facing when it stands still.

import { describe, it, expect } from 'vitest';
import { yawForInput, easeYaw, createHeroFacing } from '../../src/hero/facing.js';

const DT = 1 / 60;
const TOLERANCE = 0.01; // radians, after 2 seconds of easing

// Run the ease for `seconds` of input held in one direction.
function settle(start, input, seconds = 2) {
  let yaw = start;
  const target = yawForInput(input);
  for (let t = 0; t < seconds; t += DT) yaw = easeYaw(yaw, target, DT);
  return yaw;
}

describe('issue #86: hero faces its movement direction', () => {
  it('faces -z (yaw 0) when walking forward', () => {
    expect(Math.abs(settle(Math.PI, { x: 0, y: 1 }))).toBeLessThan(TOLERANCE);
  });

  it('faces +x (yaw -PI/2) when walking right', () => {
    expect(Math.abs(settle(0, { x: 1, y: 0 }) + Math.PI / 2)).toBeLessThan(TOLERANCE);
  });

  it('faces +z (yaw PI) when walking back', () => {
    const yaw = settle(0, { x: 0, y: -1 });
    expect(Math.abs(Math.abs(yaw) - Math.PI)).toBeLessThan(TOLERANCE);
  });

  it('faces -x (yaw +PI/2) when walking left', () => {
    expect(Math.abs(settle(0, { x: -1, y: 0 }) - Math.PI / 2)).toBeLessThan(TOLERANCE);
  });

  it('turns the short way round (no spin through the back)', () => {
    // From just under +PI to just over -PI the short arc crosses PI, so the
    // angle increases rather than sweeping back through 0.
    const next = easeYaw(Math.PI - 0.1, -Math.PI + 0.1, DT);
    expect(next).toBeGreaterThan(Math.PI - 0.1);
  });

  it('keeps the last facing when standing still', () => {
    const facing = settle(0, { x: 1, y: 0 });
    expect(yawForInput({ x: 0, y: 0 })).toBeNull();

    // With no input there is no target, so the caller leaves facing unchanged.
    let yaw = facing;
    for (let t = 0; t < 2; t += DT) {
      const target = yawForInput({ x: 0, y: 0 });
      if (target !== null) yaw = easeYaw(yaw, target, DT);
    }
    expect(yaw).toBe(facing);
  });

  it('the hero group turns to face each direction when walked (wired update)', () => {
    const group = { rotation: { y: 0 } };
    const facing = createHeroFacing(group);
    for (let t = 0; t < 2; t += DT) facing.update({ x: 1, y: 0 }, DT);
    expect(Math.abs(group.rotation.y + Math.PI / 2)).toBeLessThan(TOLERANCE);
  });

  it('the hero group keeps its facing after the player stops', () => {
    const group = { rotation: { y: 0 } };
    const facing = createHeroFacing(group);
    for (let t = 0; t < 2; t += DT) facing.update({ x: 0, y: -1 }, DT);
    const before = group.rotation.y;
    for (let t = 0; t < 2; t += DT) facing.update({ x: 0, y: 0 }, DT);
    expect(group.rotation.y).toBe(before);
  });
});
