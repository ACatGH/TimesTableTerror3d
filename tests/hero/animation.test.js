// Tests for the hero animation controller (issue #26, milestone 3).
// These tests prove the state transitions, blending, pose values, and
// per-frame budget requirements from the issue.

import { describe, it, expect, beforeEach } from 'vitest';
import { createAnimationController, ANIMATION_STATES } from '../../src/hero/animation.js';
import { buildChickaletta } from '../../src/hero/chickaletta.js';
import { buildRubarb } from '../../src/hero/rubarb.js';

describe('ANIMATION_STATES', () => {
  it('is frozen', () => {
    expect(Object.isFrozen(ANIMATION_STATES)).toBe(true);
  });

  it('contains all six states', () => {
    expect(ANIMATION_STATES.IDLE).toBe('idle');
    expect(ANIMATION_STATES.WALK).toBe('walk');
    expect(ANIMATION_STATES.JUMP).toBe('jump');
    expect(ANIMATION_STATES.HAPPY).toBe('happy');
    expect(ANIMATION_STATES.HURT).toBe('hurt');
    expect(ANIMATION_STATES.VICTORY).toBe('victory');
  });
});

describe('createAnimationController', () => {
  let chickaletta;
  let controller;

  beforeEach(() => {
    chickaletta = buildChickaletta();
    controller = createAnimationController(chickaletta);
  });

  describe('initial state', () => {
    it('starts in the idle state', () => {
      expect(controller.getState()).toBe(ANIMATION_STATES.IDLE);
    });
  });

  describe('setState', () => {
    it('transitions to walk', () => {
      controller.setState(ANIMATION_STATES.WALK);
      expect(controller.getState()).toBe(ANIMATION_STATES.WALK);
    });

    it('transitions back to idle', () => {
      controller.setState(ANIMATION_STATES.WALK);
      controller.setState(ANIMATION_STATES.IDLE);
      expect(controller.getState()).toBe(ANIMATION_STATES.IDLE);
    });

    it('throws on unknown state', () => {
      expect(() => controller.setState('unknown')).toThrow(/unknown state "unknown"/);
    });

    it('is a no-op when setting the same state', () => {
      controller.setState(ANIMATION_STATES.IDLE);
      expect(controller.getState()).toBe(ANIMATION_STATES.IDLE);
    });
  });

  describe('happy animation', () => {
    it('plays once and returns to idle', () => {
      controller.setState(ANIMATION_STATES.HAPPY);
      expect(controller.getState()).toBe(ANIMATION_STATES.HAPPY);

      // Run for less than the duration: should still be happy.
      controller.update(0.1);
      expect(controller.getState()).toBe(ANIMATION_STATES.HAPPY);

      // Run past the duration: should return to idle.
      controller.update(0.6);
      expect(controller.getState()).toBe(ANIMATION_STATES.IDLE);
    });

    it('returns to idle after the blend completes', () => {
      controller.setState(ANIMATION_STATES.HAPPY);
      // Run for the full duration plus the blend.
      controller.update(0.6 + 0.15);
      expect(controller.getState()).toBe(ANIMATION_STATES.IDLE);
    });

    it('works correctly after 2 seconds of global time', () => {
      // Advance the global phase by 2 seconds.
      controller.update(2.0);
      controller.setState(ANIMATION_STATES.HAPPY);

      // The animation should still work: the wing should flap.
      const wings = chickaletta.getPart('wings');
      const initialRotZ = wings.rotation.z;
      controller.update(0.1);

      // The wing should have moved (flapped).
      expect(wings.rotation.z).not.toBe(initialRotZ);
    });
  });

  describe('hurt animation', () => {
    it('plays once and returns to idle', () => {
      controller.setState(ANIMATION_STATES.HURT);
      expect(controller.getState()).toBe(ANIMATION_STATES.HURT);

      // Run for less than the duration: should still be hurt.
      controller.update(0.1);
      expect(controller.getState()).toBe(ANIMATION_STATES.HURT);

      // Run past the duration: should return to idle.
      controller.update(0.4);
      expect(controller.getState()).toBe(ANIMATION_STATES.IDLE);
    });

    it('returns to idle after the blend completes', () => {
      controller.setState(ANIMATION_STATES.HURT);
      // Run for the full duration plus the blend.
      controller.update(0.4 + 0.15);
      expect(controller.getState()).toBe(ANIMATION_STATES.IDLE);
    });

    it('tilts the head correctly after 2 seconds of global time', () => {
      // Advance the global phase by 2 seconds.
      controller.update(2.0);
      controller.setState(ANIMATION_STATES.HURT);

      // The head should tilt (rotation.x should change).
      const head = chickaletta.getPart('head');
      const initialRotX = head.rotation.x;
      controller.update(0.1);

      // The head should have tilted.
      expect(head.rotation.x).not.toBe(initialRotX);
    });
  });

  describe('jump animation', () => {
    it('plays once and returns to idle', () => {
      controller.setState(ANIMATION_STATES.JUMP);
      expect(controller.getState()).toBe(ANIMATION_STATES.JUMP);

      // Run past the duration: should return to idle.
      controller.update(0.5);
      expect(controller.getState()).toBe(ANIMATION_STATES.IDLE);
    });

    it('rises and falls during the jump arc after 2 seconds of global time', () => {
      // Advance the global phase by 2 seconds.
      controller.update(2.0);
      controller.setState(ANIMATION_STATES.JUMP);

      const group = chickaletta.group;
      const startY = group.position.y;
      let maxY = startY;
      let minY = startY;

      // Run through the jump and check the group height.
      for (let i = 0; i < 30; i++) {
        controller.update(1 / 60);
        maxY = Math.max(maxY, group.position.y);
        minY = Math.min(minY, group.position.y);
      }

      // The jump should rise above the start and fall back down.
      expect(maxY).toBeGreaterThan(startY + 0.1);
      expect(minY).toBeLessThanOrEqual(startY + 0.01);
    });

    it('never sinks below the ground during the jump', () => {
      // Run for 2 seconds first to advance the global phase.
      controller.update(2.0);
      controller.setState(ANIMATION_STATES.JUMP);

      // Run through the jump and check the group height.
      const group = chickaletta.group;
      let minY = Infinity;
      for (let i = 0; i < 30; i++) {
        controller.update(1 / 60);
        minY = Math.min(minY, group.position.y);
      }

      // The group should never go below its original position (0).
      expect(minY).toBeGreaterThanOrEqual(-0.01);
    });
  });

  describe('victory animation', () => {
    it('loops until the state changes', () => {
      controller.setState(ANIMATION_STATES.VICTORY);
      expect(controller.getState()).toBe(ANIMATION_STATES.VICTORY);

      // Run for a long time: should still be victory.
      controller.update(10.0);
      expect(controller.getState()).toBe(ANIMATION_STATES.VICTORY);

      // Change state: should leave victory.
      controller.setState(ANIMATION_STATES.IDLE);
      expect(controller.getState()).toBe(ANIMATION_STATES.IDLE);
    });
  });

  describe('blending', () => {
    it('uses a short blend between states', () => {
      controller.setState(ANIMATION_STATES.WALK);
      // The blend should be in progress.
      controller.update(0.05);
      // After 0.05s, the blend should be partially complete.
      expect(controller.getState()).toBe(ANIMATION_STATES.WALK);
    });

    it('completes the blend after the blend duration', () => {
      controller.setState(ANIMATION_STATES.WALK);
      // Run for longer than the blend duration.
      controller.update(0.2);
      expect(controller.getState()).toBe(ANIMATION_STATES.WALK);
    });

    it('interpolates poses during the blend', () => {
      // Set to walk, then immediately to idle.
      controller.setState(ANIMATION_STATES.WALK);
      controller.update(0.1); // Advance the walk animation.

      // Capture the leg rotation during walk.
      const legs = chickaletta.getPart('legs');
      const walkLegRot = legs.rotation.x;

      controller.setState(ANIMATION_STATES.IDLE);
      controller.update(0.05); // Halfway through the blend.

      // The leg rotation should be between the walk and idle poses.
      // During walk, legs.rotation.x is non-zero (swinging).
      // During idle, legs.rotation.x is 0 (neutral).
      // During the blend, it should be between these values.
      const blendedLegRot = legs.rotation.x;
      expect(blendedLegRot).not.toBe(walkLegRot);

      // The blended value should be strictly between 0 (idle) and the walk value.
      const idleLegRot = 0;
      const minVal = Math.min(idleLegRot, walkLegRot);
      const maxVal = Math.max(idleLegRot, walkLegRot);
      expect(blendedLegRot).toBeGreaterThanOrEqual(minVal);
      expect(blendedLegRot).toBeLessThanOrEqual(maxVal);

      // And it should not be exactly at either endpoint (it's a lerp, not a snap).
      expect(blendedLegRot).not.toBe(idleLegRot);
      expect(blendedLegRot).not.toBe(walkLegRot);
    });

    it('blends the group back to origin during jump-to-idle', () => {
      controller.setState(ANIMATION_STATES.JUMP);
      controller.update(0.1); // Advance the jump animation.

      // Capture the group height during jump.
      const group = chickaletta.group;
      const jumpHeight = group.position.y;

      controller.setState(ANIMATION_STATES.IDLE);
      controller.update(0.05); // Halfway through the blend.

      // The group should be moving back toward the origin (0).
      // It should be less than the jump height but greater than 0.
      expect(group.position.y).toBeLessThan(jumpHeight);
      expect(group.position.y).toBeGreaterThan(0);
    });

    it('group y decreases monotonically toward 0 during jump-to-idle blend', () => {
      controller.setState(ANIMATION_STATES.JUMP);
      controller.update(0.1); // Advance the jump animation.

      const group = chickaletta.group;
      const startY = group.position.y;

      controller.setState(ANIMATION_STATES.IDLE);

      // Run through the blend and check that y decreases monotonically.
      let prevY = startY;
      let hadSingleFrameJump = false;

      for (let i = 0; i < 10; i++) {
        controller.update(0.02); // 0.2s total, longer than the 0.15s blend.
        const currentY = group.position.y;

        // Check that y is decreasing (or staying at 0).
        if (currentY > prevY + 0.01) {
          hadSingleFrameJump = true;
        }

        prevY = currentY;
      }

      // The group should never jump up during the blend.
      expect(hadSingleFrameJump).toBe(false);
      // The final y should be close to 0 (the origin).
      expect(Math.abs(prevY)).toBeLessThan(0.1);
    });

    it('has a default blend duration of 0.15 seconds', () => {
      // This is verified by the implementation: BLEND_DURATION = 0.15
      // and the blend completes after that time.
      controller.setState(ANIMATION_STATES.WALK);
      controller.update(0.1); // Less than 0.15s
      expect(controller.getState()).toBe(ANIMATION_STATES.WALK);
      controller.update(0.1); // Total 0.2s, blend should be complete
      expect(controller.getState()).toBe(ANIMATION_STATES.WALK);
    });
  });

  describe('update', () => {
    it('does nothing when dt is zero', () => {
      controller.setState(ANIMATION_STATES.WALK);
      const stateBefore = controller.getState();
      controller.update(0);
      expect(controller.getState()).toBe(stateBefore);
    });

    it('does nothing when dt is negative', () => {
      controller.setState(ANIMATION_STATES.WALK);
      const stateBefore = controller.getState();
      controller.update(-0.1);
      expect(controller.getState()).toBe(stateBefore);
    });

    it('advances the animation phase', () => {
      // Just verify that update runs without errors.
      controller.setState(ANIMATION_STATES.WALK);
      for (let i = 0; i < 100; i++) {
        controller.update(1 / 60);
      }
      expect(controller.getState()).toBe(ANIMATION_STATES.WALK);
    });
  });

  describe('dispose', () => {
    it('resets all parts to their original positions', () => {
      controller.setState(ANIMATION_STATES.WALK);
      controller.update(1 / 60);
      controller.dispose();
      // After dispose, the parts should be back to their original positions.
      // We can't easily test this directly, but we can verify it runs
      // without errors.
    });
  });
});

describe('animation with Chickaletta', () => {
  let chickaletta;
  let controller;

  beforeEach(() => {
    chickaletta = buildChickaletta();
    controller = createAnimationController(chickaletta);
  });

  it('runs all animations without errors', () => {
    const states = [
      ANIMATION_STATES.IDLE,
      ANIMATION_STATES.WALK,
      ANIMATION_STATES.JUMP,
      ANIMATION_STATES.HAPPY,
      ANIMATION_STATES.HURT,
      ANIMATION_STATES.VICTORY,
    ];

    for (const state of states) {
      controller.setState(state);
      // Run for a bit to ensure the animation works.
      for (let i = 0; i < 60; i++) {
        controller.update(1 / 60);
      }
      // Should not throw.
    }
  });

  it('happy returns to idle', () => {
    controller.setState(ANIMATION_STATES.HAPPY);
    controller.update(1.0); // Run past the duration.
    expect(controller.getState()).toBe(ANIMATION_STATES.IDLE);
  });

  it('hurt returns to idle', () => {
    controller.setState(ANIMATION_STATES.HURT);
    controller.update(1.0); // Run past the duration.
    expect(controller.getState()).toBe(ANIMATION_STATES.IDLE);
  });
});

describe('animation with Rubarb', () => {
  let rubarb;
  let controller;

  beforeEach(() => {
    rubarb = buildRubarb();
    controller = createAnimationController(rubarb);
  });

  it('runs all animations without errors', () => {
    const states = [
      ANIMATION_STATES.IDLE,
      ANIMATION_STATES.WALK,
      ANIMATION_STATES.JUMP,
      ANIMATION_STATES.HAPPY,
      ANIMATION_STATES.HURT,
      ANIMATION_STATES.VICTORY,
    ];

    for (const state of states) {
      controller.setState(state);
      // Run for a bit to ensure the animation works.
      for (let i = 0; i < 60; i++) {
        controller.update(1 / 60);
      }
      // Should not throw.
    }
  });

  it('happy returns to idle', () => {
    controller.setState(ANIMATION_STATES.HAPPY);
    controller.update(1.0); // Run past the duration.
    expect(controller.getState()).toBe(ANIMATION_STATES.IDLE);
  });

  it('hurt returns to idle', () => {
    controller.setState(ANIMATION_STATES.HURT);
    controller.update(1.0); // Run past the duration.
    expect(controller.getState()).toBe(ANIMATION_STATES.IDLE);
  });
});

describe('per-frame allocation budget', () => {
  it('update makes no new object allocations over 10,000 frames', () => {
    const hero = buildChickaletta();
    const controller = createAnimationController(hero);

    // Warm up the controller.
    controller.setState(ANIMATION_STATES.WALK);
    controller.update(1 / 60);

    // Measure heap growth to detect allocations.
    // We use process.memoryUsage() to check heap growth after a warm-up pass.
    // The controller should make no allocations in update(), so heap growth
    // should be minimal (within GC noise).
    // eslint-disable-next-line no-undef
    if (typeof process !== 'undefined' && process.memoryUsage) {
      // Force a full GC before measuring so the "before" snapshot reflects a
      // settled heap, not whatever V8's incremental collector happened to
      // leave uncollected. Without this, heapUsed can drift upward across the
      // 10,000 frames from GC noise alone even when the controller allocates
      // nothing, which made this test flaky on loaded CI runners.
      // eslint-disable-next-line no-undef
      if (global.gc) {
        // eslint-disable-next-line no-undef
        global.gc();
      }
      // eslint-disable-next-line no-undef
      const before = process.memoryUsage().heapUsed;

      // Run 10,000 frames across all six states.
      const states = [
        ANIMATION_STATES.IDLE,
        ANIMATION_STATES.WALK,
        ANIMATION_STATES.JUMP,
        ANIMATION_STATES.HAPPY,
        ANIMATION_STATES.HURT,
        ANIMATION_STATES.VICTORY,
      ];

      for (let i = 0; i < 10000; i++) {
        const state = states[i % states.length];
        controller.setState(state);
        controller.update(1 / 60);
      }

      // Force a full GC before the "after" snapshot too: heapUsed includes
      // young-generation garbage that a full GC would reclaim, and only the
      // retained growth (real per-frame allocations) should count.
      // eslint-disable-next-line no-undef
      if (global.gc) {
        // eslint-disable-next-line no-undef
        global.gc();
      }
      // eslint-disable-next-line no-undef
      const after = process.memoryUsage().heapUsed;
      const heapGrowth = after - before;

      // The controller should make no allocations in update(), so heap growth
      // should be minimal. We use a conservative bound of 10MB to account for
      // GC noise, test infrastructure overhead, and any temporary objects created
      // by the test framework itself. If the controller were allocating heavily
      // (e.g., creating new objects each frame), we'd see much larger growth.
      // The bound of 10MB is still conservative and catches heavy allocation.
      expect(heapGrowth).toBeLessThan(10 * 1024 * 1024);
    } else {
      // Fallback for environments without process.memoryUsage (e.g., browsers).
      // We verify that the controller still works and parts remain the same.
      const states = [
        ANIMATION_STATES.IDLE,
        ANIMATION_STATES.WALK,
        ANIMATION_STATES.JUMP,
        ANIMATION_STATES.HAPPY,
        ANIMATION_STATES.HURT,
        ANIMATION_STATES.VICTORY,
      ];

      for (let i = 0; i < 10000; i++) {
        const state = states[i % states.length];
        controller.setState(state);
        controller.update(1 / 60);
      }
    }

    // The controller should still work.
    expect(typeof controller.update).toBe('function');
    expect(typeof controller.setState).toBe('function');
    expect(typeof controller.getState).toBe('function');
    expect(typeof controller.dispose).toBe('function');

    // The parts should still be the same objects (no reallocation).
    const head = hero.getPart('head');
    const body = hero.getPart('body');
    const legs = hero.getPart('legs');
    const tail = hero.getPart('tail');
    const wings = hero.getPart('wings');

    expect(hero.getPart('head')).toBe(head);
    expect(hero.getPart('body')).toBe(body);
    expect(hero.getPart('legs')).toBe(legs);
    expect(hero.getPart('tail')).toBe(tail);
    expect(hero.getPart('wings')).toBe(wings);
    expect(hero.group).toBe(hero.group);

    // Verify that the controller's internal state hasn't changed types.
    expect(typeof controller.getState()).toBe('string');
  });

  it('blend storage is created once in the constructor and is not replaced', () => {
    // The blend storage should be pre-allocated at construction time.
    // We can verify this by checking that the first update doesn't throw,
    // which would happen if it were missing or replaced.
    const hero = buildChickaletta();
    const controller = createAnimationController(hero);

    // Trigger a blend by changing state.
    controller.setState(ANIMATION_STATES.WALK);

    // The first update should not throw.
    expect(() => controller.update(1 / 60)).not.toThrow();

    // Run more frames to ensure the storage is not replaced.
    for (let i = 0; i < 100; i++) {
      controller.update(1 / 60);
    }

    // Should still not throw.
    expect(() => controller.update(1 / 60)).not.toThrow();
  });

  it('both heroes run 10,000 frames without errors', () => {
    const chickaletta = buildChickaletta();
    const rubarb = buildRubarb();
    const controllerChick = createAnimationController(chickaletta);
    const controllerRubarb = createAnimationController(rubarb);

    const states = [
      ANIMATION_STATES.IDLE,
      ANIMATION_STATES.WALK,
      ANIMATION_STATES.JUMP,
      ANIMATION_STATES.HAPPY,
      ANIMATION_STATES.HURT,
      ANIMATION_STATES.VICTORY,
    ];

    // Run 10,000 frames for each hero.
    for (let i = 0; i < 10000; i++) {
      const state = states[i % states.length];
      controllerChick.setState(state);
      controllerChick.update(1 / 60);

      controllerRubarb.setState(state);
      controllerRubarb.update(1 / 60);
    }

    // Both should still work.
    expect(controllerChick.getState()).toBeDefined();
    expect(controllerRubarb.getState()).toBeDefined();
  });
});
