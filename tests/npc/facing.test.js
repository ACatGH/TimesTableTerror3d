// Tests for NPC and boss facing (issue #87).

import { describe, it, expect } from 'vitest';
import { faceHero, NPC_FACE_RANGE } from '../../src/npc/facing.js';
import { yawForDirection } from '../../src/hero/facing.js';

describe('faceHero', () => {
  it('turns the NPC toward the hero when the hero is near', () => {
    const group = { rotation: { y: 0 } };
    const npc = { x: 0, z: 0 };
    const hero = { x: 4, z: 0 };
    for (let i = 0; i < 300; i += 1) faceHero(group, npc, hero, 1 / 60);
    expect(group.rotation.y).toBeCloseTo(yawForDirection(4, 0), 3);
  });

  it('keeps its facing when the hero is out of range', () => {
    const group = { rotation: { y: 1.2 } };
    faceHero(group, { x: 0, z: 0 }, { x: NPC_FACE_RANGE + 5, z: 0 }, 1 / 60);
    expect(group.rotation.y).toBe(1.2);
  });
});
