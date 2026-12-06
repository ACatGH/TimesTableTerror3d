import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  createFollowCamera,
  rayHitDistance,
  DEFAULT_FOLLOW_OFFSET,
  DEFAULT_LOOK_HEIGHT,
  MIN_DISTANCE,
  MARGIN,
} from '../../src/engine/follow-camera.js';
import { buildMeadow } from '../../src/world/level.js';
import { stepHero, HERO_RADIUS } from '../../src/hero/movement.js';

const DT = 1 / 60;

function distanceTo(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function isInside(pos, o) {
  if (o.kind === 'box') {
    return Math.abs(pos.x - o.x) < o.hw && Math.abs(pos.z - o.z) < o.hd;
  }
  return Math.hypot(pos.x - o.x, pos.z - o.z) < o.r;
}

describe('rayHitDistance', () => {
  it('finds the entry point of a circle', () => {
    // Ray from the origin towards +z hits the trunk surface at 4 - 0.5.
    expect(rayHitDistance(0, 0, 0, 1, { x: 0, z: 4, r: 0.5 })).toBeCloseTo(3.5);
  });
  it('returns null when the ray misses', () => {
    expect(rayHitDistance(0, 0, 0, 1, { x: 3, z: 4, r: 0.5 })).toBeNull();
  });
  it('finds the entry face of a box', () => {
    expect(
      rayHitDistance(0, 0, 0, 1, { kind: 'box', x: 0, z: 5, hw: 0.9, hd: 0.9 }),
    ).toBeCloseTo(4.1);
  });
  it('returns null for a ray parallel to and outside a box', () => {
    expect(
      rayHitDistance(3, 0, 0, 1, { kind: 'box', x: 0, z: 5, hw: 0.9, hd: 0.9 }),
    ).toBeNull();
  });
});

describe('createFollowCamera easing', () => {
  it('starts behind and above the hero', () => {
    const cam = createFollowCamera({ hero: { x: 2, z: -3 } });
    expect(cam.position).toEqual({
      x: 2 + DEFAULT_FOLLOW_OFFSET.x,
      y: DEFAULT_FOLLOW_OFFSET.y,
      z: -3 + DEFAULT_FOLLOW_OFFSET.z,
    });
  });

  it('converges toward the target over time', () => {
    const hero = { x: 0, z: 0 };
    const cam = createFollowCamera({ hero });
    // Teleport the hero: the camera now has to catch up from behind.
    hero.x = 10;
    const target = { x: 10 + DEFAULT_FOLLOW_OFFSET.x, y: DEFAULT_FOLLOW_OFFSET.y, z: DEFAULT_FOLLOW_OFFSET.z };

    let prev = distanceTo(cam.position, target);
    for (let i = 0; i < 30; i++) {
      cam.update(DT);
      const d = distanceTo(cam.position, target);
      expect(d).toBeLessThan(prev); // strictly closer every frame
      prev = d;
    }
    // A couple of simulated seconds is enough to settle.
    for (let i = 0; i < 90; i++) cam.update(DT);
    expect(distanceTo(cam.position, target)).toBeLessThan(0.01);
  });

  it('treats a non-positive dt as a no-op', () => {
    const hero = { x: 0, z: 0 };
    const cam = createFollowCamera({ hero });
    hero.x = 10;
    const before = { ...cam.position };
    cam.update(0);
    cam.update(-1);
    expect(cam.position).toEqual(before);
  });

  it('does not mutate the hero or the obstacles', () => {
    const hero = { x: 0, z: 0 };
    const obstacles = [{ x: 0, z: 4, r: 0.5 }];
    const cam = createFollowCamera({ hero, obstacles });
    hero.x = 5;
    const heroSnapshot = { ...hero };
    const obstacleSnapshot = JSON.parse(JSON.stringify(obstacles));
    cam.update(DT);
    cam.snap();
    expect(hero).toEqual(heroSnapshot);
    expect(obstacles).toEqual(obstacleSnapshot);
  });

  it('keeps the camera straight above when the offset has no horizontal part', () => {
    const cam = createFollowCamera({ hero: { x: 1, z: 1 }, offset: { x: 0, y: 4, z: 0 } });
    cam.update(DT);
    expect(cam.position.x).toBeCloseTo(1);
    expect(cam.position.z).toBeCloseTo(1);
    expect(cam.position.y).toBeCloseTo(4);
  });
});

describe('createFollowCamera obstacle pull-in', () => {
  it('moves closer when a tree trunk is between camera and hero', () => {
    const hero = { x: 0, z: 0 };
    const obstacles = [{ x: 0, z: 4, r: 0.5 }];
    const cam = createFollowCamera({ hero, obstacles });
    cam.snap();
    // Surface at 3.5 from the hero, minus the clearance margin.
    expect(cam.position.z).toBeCloseTo(3.5 - MARGIN);
    expect(cam.position.y).toBeCloseTo(DEFAULT_FOLLOW_OFFSET.y);
    const horizontal = Math.hypot(cam.position.x - hero.x, cam.position.z - hero.z);
    expect(horizontal).toBeLessThan(DEFAULT_FOLLOW_OFFSET.z);
  });

  it('pulls in for a box obstacle too', () => {
    const cam = createFollowCamera({
      hero: { x: 0, z: 0 },
      obstacles: [{ kind: 'box', x: 0, z: 5, hw: 0.9, hd: 0.9 }],
    });
    cam.snap();
    // Near face at 4.1 from the hero, minus the clearance margin.
    expect(cam.position.z).toBeCloseTo(4.1 - MARGIN);
  });

  it('never lets the min-distance floor put the camera inside an obstacle', () => {
    // Trunk surface only 2.5 from the hero: closer than MIN_DISTANCE, so the
    // camera stays just short of the surface instead of inside the trunk.
    const cam = createFollowCamera({ hero: { x: 0, z: 0 }, obstacles: [{ x: 0, z: 3, r: 0.5 }] });
    cam.snap();
    expect(cam.position.z).toBeCloseTo(2.5 - MARGIN);
    expect(isInside(cam.position, { x: 0, z: 3, r: 0.5 })).toBe(false);
    expect(MIN_DISTANCE).toBeGreaterThan(2.5 - MARGIN); // the floor really was skipped
  });

  it('leaves the camera at the full offset when nothing blocks', () => {
    const cam = createFollowCamera({ hero: { x: 0, z: 0 }, obstacles: [] });
    cam.snap();
    expect(cam.position).toEqual({ x: 0, y: 4, z: 8 });
  });

  it('never ends up inside an obstacle while the hero walks past one', () => {
    const obstacles = [{ x: 0, z: 4, r: 0.5 }, { kind: 'box', x: 2, z: 6, hw: 0.9, hd: 0.9 }];
    const hero = { x: 0, z: 0 };
    const cam = createFollowCamera({ hero, obstacles });
    // Walk the hero around and past the obstacles while the camera eases.
    for (let i = 0; i < 240; i++) {
      const angle = (i / 240) * Math.PI * 2;
      hero.x = Math.cos(angle) * 3;
      hero.z = Math.sin(angle) * 3;
      cam.update(DT);
      for (const o of obstacles) {
        expect(isInside(cam.position, o)).toBe(false);
      }
    }
  });
});

describe('follow camera across the meadow', () => {
  // Scripted walk: north, east, north, west — enough to cross the meadow and
  // brush past trees and blocks on the way.
  const script = [
    { x: 0, y: 1, until: 1.0 },
    { x: 1, y: 0, until: 6.0 },
    { x: 0, y: 1, until: 2.0 },
    { x: -1, y: 0, until: 6.0 },
  ];

  it('keeps the hero inside the view frustum on every frame', () => {
    const level = buildMeadow();
    const hero = { ...level.spawn };
    const cam = createFollowCamera({ hero, obstacles: level.obstacles });

    // A real perspective camera with the same parameters as the game's.
    const view = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 200);

    let phase = 0;
    let phaseT = 0;
    let pulledIn = false;
    const frames = Math.round(15 / DT);
    for (let i = 0; i < frames; i++) {
      const seg = script[phase];
      if (phaseT >= seg.until) {
        phase = (phase + 1) % script.length;
        phaseT = 0;
      }
      const cur = script[phase];
      const next = stepHero(hero, cur, DT, level.obstacles);
      hero.x = next.x;
      hero.z = next.z;
      cam.update(DT);
      phaseT += DT;

      // The hero (cube centre at y = HERO_RADIUS) must project into view.
      view.position.set(cam.position.x, cam.position.y, cam.position.z);
      view.lookAt(hero.x, DEFAULT_LOOK_HEIGHT, hero.z);
      view.updateMatrixWorld();
      const ndc = new THREE.Vector3(hero.x, HERO_RADIUS, hero.z).project(view);
      expect(Math.abs(ndc.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(ndc.y)).toBeLessThanOrEqual(1);

      // The walk really does put obstacles between camera and hero.
      const horizontal = Math.hypot(cam.position.x - hero.x, cam.position.z - hero.z);
      if (horizontal < DEFAULT_FOLLOW_OFFSET.z - 1e-6) pulledIn = true;
      for (const o of level.obstacles) {
        expect(isInside(cam.position, o)).toBe(false);
      }
    }
    expect(pulledIn).toBe(true);
  });
});