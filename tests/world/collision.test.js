// Ground-plane collision (Milestone 2, issue #17).
import { describe, it, expect } from 'vitest';
import { resolveObstacles } from '../../src/world/collision.js';

const R = 0.5; // hero radius used throughout these tests
const tree = { x: 0, z: 0, r: 0.5 }; // circle obstacle, contact distance 1.0
const box = { kind: 'box', x: 0, z: 0, hw: 1, hd: 1 }; // expanded face at 1.5

describe('resolveObstacles: circles', () => {
  it('pushes a point out of a tree trunk to the contact distance', () => {
    const p = resolveObstacles({ x: 0.2, z: 0 }, [tree], R);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(0.5 + R);
    expect(p.x).toBeCloseTo(1.0);
    expect(p.z).toBeCloseTo(0);
  });

  it('treats an obstacle without a kind as a circle', () => {
    const p = resolveObstacles({ x: 0, z: -0.3 }, [{ x: 0, z: 0, r: 0.5 }], R);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(1.0);
  });

  it('leaves a point outside the contact distance alone', () => {
    expect(resolveObstacles({ x: 3, z: 4 }, [tree], R)).toEqual({ x: 3, z: 4 });
  });

  it('does not mutate the input position', () => {
    const pos = { x: 0.2, z: 0 };
    resolveObstacles(pos, [tree], R);
    expect(pos).toEqual({ x: 0.2, z: 0 });
  });
});

describe('resolveObstacles: boxes', () => {
  it('pushes a point out of the +x face', () => {
    const p = resolveObstacles({ x: 1.2, z: 0 }, [box], R);
    expect(p.x).toBeCloseTo(1 + R);
    expect(p.z).toBeCloseTo(0);
  });

  it('pushes a point out of the -x face', () => {
    const p = resolveObstacles({ x: -1.2, z: 0 }, [box], R);
    expect(p.x).toBeCloseTo(-(1 + R));
  });

  it('pushes a point out of the +z face', () => {
    const p = resolveObstacles({ x: 0, z: 1.2 }, [box], R);
    expect(p.z).toBeCloseTo(1 + R);
    expect(p.x).toBeCloseTo(0);
  });

  it('pushes a point out of the -z face', () => {
    const p = resolveObstacles({ x: 0, z: -1.2 }, [box], R);
    expect(p.z).toBeCloseTo(-(1 + R));
  });

  it('leaves a point resting exactly on the expanded face alone', () => {
    expect(resolveObstacles({ x: 1 + R, z: 0 }, [box], R)).toEqual({ x: 1 + R, z: 0 });
  });

  it('leaves a point outside the box alone', () => {
    expect(resolveObstacles({ x: 5, z: -5 }, [box], R)).toEqual({ x: 5, z: -5 });
  });

  it('does not mutate the input position', () => {
    const pos = { x: 1.2, z: 0 };
    resolveObstacles(pos, [box], R);
    expect(pos).toEqual({ x: 1.2, z: 0 });
  });
});

describe('resolveObstacles: mixed', () => {
  it('resolves each shape with its own rule when both are present', () => {
    const circle = { x: 0, z: 0, r: 0.5 };
    const box = { kind: 'box', x: 10, z: 0, hw: 1, hd: 1 };
    // A point in the circle is pushed radially; the far box is left alone.
    const p = resolveObstacles({ x: 0.2, z: 0 }, [circle, box], R);
    expect(p.x).toBeCloseTo(1.0);
    expect(p.z).toBeCloseTo(0);
    // A point in the box is pushed out of its nearest face; the far circle
    // is left alone.
    const q = resolveObstacles({ x: 10.2, z: 0 }, [circle, box], R);
    expect(q.x).toBeCloseTo(11.5); // maxX = 10 + hw + R
    expect(q.z).toBeCloseTo(0);
  });
});
