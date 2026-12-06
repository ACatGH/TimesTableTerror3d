// Hero animation state machine (issue #26, milestone 3).
//
// Pure-JS animation controller with no Three.js or DOM dependencies, so it
// can be unit-tested without a browser (matching the pattern of movement.js
// and follow-camera.js). The controller drives named voxel parts from the
// voxel model builder (src/engine/voxel.js) through a simple state machine.
//
// Six states: idle, walk, jump, happy, hurt, victory.
// - idle: gentle body bob (default state)
// - walk: leg swing + body bob
// - jump: brief upward hop, then returns to idle
// - happy: one-shot wing flap + body bounce, then returns to idle
// - hurt: one-shot head tilt + body lean, then returns to idle
// - victory: repeating dance (body sway + wing/arm wave), loops until changed
//
// Per-frame budget: update(dt) makes no new object allocations. All
// intermediate values are stored in pre-allocated fields on the controller.

/** The six animation states, frozen so they cannot be accidentally mutated. */
export const ANIMATION_STATES = Object.freeze({
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  HAPPY: 'happy',
  HURT: 'hurt',
  VICTORY: 'victory',
});

// One-shot animation durations in seconds.
const HAPPY_DURATION = 0.6;
const HURT_DURATION = 0.4;
const JUMP_DURATION = 0.4;

// Blend transition duration in seconds.
const BLEND_DURATION = 0.15;

// Animation frequencies (radians per second for rotations, units per second
// for translations). These are tuned to look good at the default 60 fps but
// the controller is frame-rate independent.
const IDLE_BOB_FREQ = 2.0; // Hz
const IDLE_BOB_AMPLITUDE = 0.05; // world units
const WALK_LEG_FREQ = 3.0; // Hz
const WALK_LEG_AMPLITUDE = 0.4; // radians
const WALK_BOB_FREQ = 3.0; // Hz
const WALK_BOB_AMPLITUDE = 0.03; // world units
const JUMP_HEIGHT = 0.8; // world units
const HAPPY_WING_FREQ = 6.0; // Hz
const HAPPY_WING_AMPLITUDE = 0.5; // radians
const HAPPY_BOUNCE_AMPLITUDE = 0.1; // world units
const HURT_HEAD_AMPLITUDE = 0.3; // radians
const HURT_BODY_AMPLITUDE = 0.15; // radians
const VICTORY_SWAY_FREQ = 2.5; // Hz
const VICTORY_SWAY_AMPLITUDE = 0.2; // radians
const VICTORY_WING_FREQ = 5.0; // Hz
const VICTORY_WING_AMPLITUDE = 0.6; // radians

/**
 * Part name mapping: Chickaletta uses "wings", Rubarb uses "arms".
 * The controller tries both names and uses whichever the model has.
 */
const WING_PART_NAMES = ['wings', 'arms'];

/**
 * Create an animation controller for a voxel model.
 *
 * @param {object} model  the voxel model from src/engine/voxel.js:
 *   { group, getPart, cubeCount, dispose }
 * @param {object} [options]
 * @param {number} [options.blendDuration]  blend transition duration in seconds (default 0.15)
 * @returns {{
 *   setState: (state: string) => void,
 *   update: (dt: number) => void,
 *   getState: () => string,
 *   dispose: () => void,
 * }}
 */
export function createAnimationController(model, { blendDuration = BLEND_DURATION } = {}) {
  // Resolve the wing/arm part name once at construction time.
  let wingPartName = null;
  for (const name of WING_PART_NAMES) {
    try {
      model.getPart(name);
      wingPartName = name;
      break;
    } catch {
      // This hero doesn't have this part name; try the next.
    }
  }

  // Cache the parts we'll animate. We resolve them once and store the
  // references so update() never calls getPart() (no allocation, no error).
  const head = model.getPart('head');
  const body = model.getPart('body');
  const legs = model.getPart('legs');
  const tail = model.getPart('tail');
  const wings = wingPartName ? model.getPart(wingPartName) : null;
  const group = model.group;

  // Store the original positions so we can restore them when resetting.
  const headOrigY = head.position.y;
  const bodyOrigY = body.position.y;
  const groupOrigY = group.position.y;
  const tailOrigY = tail.position.y;
  const wingsOrigRotZ = wings ? wings.rotation.z : 0;

  // Current and previous state tracking.
  let currentState = ANIMATION_STATES.IDLE;
  let previousState = ANIMATION_STATES.IDLE;

  // Blend state: how far through the blend we are (0 = fully previous,
  // 1 = fully current). No allocation per frame.
  let blendProgress = 1.0;

  // Per-state elapsed counters: one for the current state and one frozen
  // for the previous state. When a one-shot is interrupted, we freeze its
  // elapsed time so the blend source doesn't keep advancing. This ensures
  // that transitioning from jump to idle blends smoothly back to the ground
  // rather than snapping.
  let stateElapsed = 0;
  let prevStateElapsed = 0;

  // Animation phase accumulator: advances with dt, used for looping
  // states (idle, walk, victory). No allocation per frame.
  let phase = 0;

  // Captured source values for blending: when a state transition interrupts
  // an ongoing blend, we capture the actual displayed transform values so the
  // new blend starts from what was on screen, not from a pure pose.
  const capturedSource = {
    headRotX: 0, headRotZ: 0, headPosY: 0,
    bodyRotX: 0, bodyRotZ: 0, bodyPosY: 0,
    legsRotX: 0, legsPosY: 0,
    tailRotX: 0, tailRotZ: 0, tailPosY: 0,
    wingsRotZ: 0,
    groupPosY: 0,
  };
  let hasCapturedSource = false;

  /**
   * Reset all part transforms to their original positions/rotations.
   * Called before applying a new pose so we don't accumulate drift.
   */
  function resetParts() {
    head.rotation.x = 0;
    head.rotation.z = 0;
    head.position.y = headOrigY;

    body.rotation.x = 0;
    body.rotation.z = 0;
    body.position.y = bodyOrigY;

    legs.rotation.x = 0;
    legs.position.y = 0; // legs pivot is at y=2, so position.y is already set

    tail.rotation.x = 0;
    tail.rotation.z = 0;
    tail.position.y = tailOrigY;

    if (wings) {
      wings.rotation.z = wingsOrigRotZ;
    }

    group.position.y = groupOrigY;
  }

  /**
   * Apply the idle pose at the given phase.
   * Gentle body bob: sinusoidal y translation.
   */
  function applyIdle(p) {
    const bob = Math.sin(p * IDLE_BOB_FREQ * Math.PI * 2) * IDLE_BOB_AMPLITUDE;
    body.position.y = bodyOrigY + bob;
  }

  /**
   * Apply the walk pose at the given phase.
   * Leg swing (rotation.x on legs) + body bob.
   */
  function applyWalk(p) {
    const legSwing = Math.sin(p * WALK_LEG_FREQ * Math.PI * 2) * WALK_LEG_AMPLITUDE;
    legs.rotation.x = legSwing;

    const bob = Math.sin(p * WALK_BOB_FREQ * Math.PI * 2) * WALK_BOB_AMPLITUDE;
    body.position.y = bodyOrigY + bob;

    // Tail wag: subtle rotation.z
    const tailWag = Math.sin(p * WALK_LEG_FREQ * Math.PI * 2) * 0.15;
    tail.rotation.z = tailWag;
  }

  /**
   * Apply the jump pose at the given progress (0 to 1).
   * Brief upward hop: y translation on the whole group.
   */
  function applyJump(progress) {
    // Parabolic arc: height = 4 * h * p * (1 - p)
    const p = Math.max(0, Math.min(1, progress));
    const h = JUMP_HEIGHT;
    const jumpY = 4 * h * p * (1 - p);
    group.position.y = groupOrigY + jumpY;
  }

  /**
   * Apply the happy pose at the given progress (0 to 1).
   * Wing flap + body bounce.
   */
  function applyHappy(progress) {
    const p = Math.max(0, Math.min(1, progress));
    if (wings) {
      const flap = Math.sin(p * HAPPY_WING_FREQ * Math.PI * 2) * HAPPY_WING_AMPLITUDE;
      wings.rotation.z = flap;
    }

    // Body bounce: a quick up-down
    const bounce = Math.sin(p * Math.PI * 3) * HAPPY_BOUNCE_AMPLITUDE;
    body.position.y = bodyOrigY + bounce;
  }

  /**
   * Apply the hurt pose at the given progress (0 to 1).
   * Head tilt + body lean.
   */
  function applyHurt(progress) {
    const p = Math.max(0, Math.min(1, progress));
    // Head tilts back (rotation.x negative = tilt up/back)
    const headTilt = Math.sin(p * Math.PI) * HURT_HEAD_AMPLITUDE;
    head.rotation.x = -headTilt;

    // Body leans back
    const bodyLean = Math.sin(p * Math.PI) * HURT_BODY_AMPLITUDE;
    body.rotation.x = -bodyLean;
  }

  /**
   * Apply the victory pose at the given phase.
   * Body sway + wing/arm wave.
   */
  function applyVictory(p) {
    // Body sway: rotation.z
    const sway = Math.sin(p * VICTORY_SWAY_FREQ * Math.PI * 2) * VICTORY_SWAY_AMPLITUDE;
    body.rotation.z = sway;

    // Wing/arm wave
    if (wings) {
      const wave = Math.sin(p * VICTORY_WING_FREQ * Math.PI * 2) * VICTORY_WING_AMPLITUDE;
      wings.rotation.z = wave;
    }

    // Tail wag
    const tailWag = Math.sin(p * VICTORY_SWAY_FREQ * Math.PI * 2) * 0.2;
    tail.rotation.z = tailWag;
  }

  /**
   * Get the duration for a one-shot state, or 0 if it's not one-shot.
   */
  function getOneShotDuration(state) {
    if (state === ANIMATION_STATES.HAPPY) return HAPPY_DURATION;
    if (state === ANIMATION_STATES.HURT) return HURT_DURATION;
    if (state === ANIMATION_STATES.JUMP) return JUMP_DURATION;
    return 0;
  }

  /**
   * Check if a state is one-shot (has a finite duration).
   */
  function isOneShot(state) {
    return getOneShotDuration(state) > 0;
  }

  /**
   * Capture the current displayed transform values into capturedSource.
   * Called when a state transition interrupts an ongoing blend, so the new
   * blend starts from what was actually on screen rather than from a pure pose.
   */
  function captureCurrentDisplay() {
    capturedSource.headRotX = head.rotation.x;
    capturedSource.headRotZ = head.rotation.z;
    capturedSource.headPosY = head.position.y;
    capturedSource.bodyRotX = body.rotation.x;
    capturedSource.bodyRotZ = body.rotation.z;
    capturedSource.bodyPosY = body.position.y;
    capturedSource.legsRotX = legs.rotation.x;
    capturedSource.legsPosY = legs.position.y;
    capturedSource.tailRotX = tail.rotation.x;
    capturedSource.tailRotZ = tail.rotation.z;
    capturedSource.tailPosY = tail.position.y;
    capturedSource.wingsRotZ = wings ? wings.rotation.z : 0;
    capturedSource.groupPosY = group.position.y;
    hasCapturedSource = true;
  }

  /**
   * Compute the time parameter for a state.
   * One-shot states use progress (elapsed / duration, 0 to 1).
   * Looping states use the global phase.
   */
  function computeTime(state, elapsed) {
    const duration = getOneShotDuration(state);
    return duration > 0 ? elapsed / duration : phase;
  }

  /**
   * Apply a pose for the given state at the given time parameter.
   * For one-shot states (jump, happy, hurt), time is progress (0 to 1).
   * For looping states (idle, walk, victory), time is the global phase.
   * No allocation: all values are computed and applied in place.
   */
  function applyPose(state, time) {
    switch (state) {
      case ANIMATION_STATES.IDLE:
        applyIdle(time);
        break;
      case ANIMATION_STATES.WALK:
        applyWalk(time);
        break;
      case ANIMATION_STATES.JUMP:
        applyJump(time);
        break;
      case ANIMATION_STATES.HAPPY:
        applyHappy(time);
        break;
      case ANIMATION_STATES.HURT:
        applyHurt(time);
        break;
      case ANIMATION_STATES.VICTORY:
        applyVictory(time);
        break;
    }
  }

  /**
   * Apply a blended pose: lerp between the previous and current state.
   * Uses pre-allocated blendStorage to avoid per-frame allocations.
   * If a source was captured (from an interrupted blend), uses that as the
   * blend source instead of the pure previous pose.
   */
  function applyBlendedPose(prevState, currentState, blendP, prevTime, currTime) {
    // Determine the blend source: either the captured display values or the
    // pure previous pose.
    let srcHeadRotX, srcHeadRotZ, srcHeadPosY;
    let srcBodyRotX, srcBodyRotZ, srcBodyPosY;
    let srcLegsRotX, srcLegsPosY;
    let srcTailRotX, srcTailRotZ, srcTailPosY;
    let srcWingsRotZ, srcGroupPosY;

    if (hasCapturedSource) {
      // Use the captured display values.
      srcHeadRotX = capturedSource.headRotX;
      srcHeadRotZ = capturedSource.headRotZ;
      srcHeadPosY = capturedSource.headPosY;
      srcBodyRotX = capturedSource.bodyRotX;
      srcBodyRotZ = capturedSource.bodyRotZ;
      srcBodyPosY = capturedSource.bodyPosY;
      srcLegsRotX = capturedSource.legsRotX;
      srcLegsPosY = capturedSource.legsPosY;
      srcTailRotX = capturedSource.tailRotX;
      srcTailRotZ = capturedSource.tailRotZ;
      srcTailPosY = capturedSource.tailPosY;
      srcWingsRotZ = capturedSource.wingsRotZ;
      srcGroupPosY = capturedSource.groupPosY;
    } else {
      // Apply previous pose and capture values into pre-allocated storage.
      applyPose(prevState, prevTime);
      srcHeadRotX = head.rotation.x;
      srcHeadRotZ = head.rotation.z;
      srcHeadPosY = head.position.y;
      srcBodyRotX = body.rotation.x;
      srcBodyRotZ = body.rotation.z;
      srcBodyPosY = body.position.y;
      srcLegsRotX = legs.rotation.x;
      srcLegsPosY = legs.position.y;
      srcTailRotX = tail.rotation.x;
      srcTailRotZ = tail.rotation.z;
      srcTailPosY = tail.position.y;
      srcWingsRotZ = wings ? wings.rotation.z : 0;
      srcGroupPosY = group.position.y;
    }

    // Apply current pose.
    applyPose(currentState, currTime);

    // Lerp between source and current.
    const t = blendP;
    head.rotation.x = srcHeadRotX + (head.rotation.x - srcHeadRotX) * t;
    head.rotation.z = srcHeadRotZ + (head.rotation.z - srcHeadRotZ) * t;
    head.position.y = srcHeadPosY + (head.position.y - srcHeadPosY) * t;

    body.rotation.x = srcBodyRotX + (body.rotation.x - srcBodyRotX) * t;
    body.rotation.z = srcBodyRotZ + (body.rotation.z - srcBodyRotZ) * t;
    body.position.y = srcBodyPosY + (body.position.y - srcBodyPosY) * t;

    legs.rotation.x = srcLegsRotX + (legs.rotation.x - srcLegsRotX) * t;
    legs.position.y = srcLegsPosY + (legs.position.y - srcLegsPosY) * t;

    tail.rotation.x = srcTailRotX + (tail.rotation.x - srcTailRotX) * t;
    tail.rotation.z = srcTailRotZ + (tail.rotation.z - srcTailRotZ) * t;
    tail.position.y = srcTailPosY + (tail.position.y - srcTailPosY) * t;

    if (wings) {
      wings.rotation.z = srcWingsRotZ + (wings.rotation.z - srcWingsRotZ) * t;
    }

    // For the group transform: when blending from a one-shot (which writes
    // group.position.y) to a looping state (which doesn't), we blend back to
    // the origin (groupOrigY). Otherwise, normal lerp between the two poses.
    if (isOneShot(prevState) && !isOneShot(currentState)) {
      group.position.y = srcGroupPosY + (groupOrigY - srcGroupPosY) * t;
    } else {
      group.position.y = srcGroupPosY + (group.position.y - srcGroupPosY) * t;
    }
  }

  return {
    /**
     * Set the animation state. Triggers a blend transition.
     * @param {string} state  one of the ANIMATION_STATES values
     */
    setState(state) {
      if (!Object.values(ANIMATION_STATES).includes(state)) {
        throw new Error(`createAnimationController: unknown state "${state}"`);
      }
      if (state === currentState) return;

      // Capture the current displayed values so the new blend starts from
      // what was actually on screen, not from a pure pose. This is critical
      // for smooth transitions when interrupting an ongoing blend.
      captureCurrentDisplay();

      // Freeze the previous state's elapsed time so the blend source is stable.
      // This is critical for smooth transitions: when interrupting a one-shot
      // (like jump), we don't want its pose to keep advancing during the blend.
      prevStateElapsed = stateElapsed;

      previousState = currentState;
      currentState = state;
      blendProgress = 0;
      stateElapsed = 0; // Reset the per-state elapsed counter for the new state.
    },

    /**
     * Advance the animation by dt seconds.
     * @param {number} dt  time delta in seconds
     */
    update(dt) {
      if (!(dt > 0)) return;

      // Advance the global phase (used by looping states).
      phase += dt;

      // Advance the per-state elapsed counter (used by one-shot states).
      stateElapsed += dt;

      // Advance the blend progress.
      if (blendProgress < 1.0) {
        blendProgress = Math.min(1.0, blendProgress + dt / blendDuration);
        // Clear the captured source once the blend is complete.
        if (blendProgress >= 1.0) {
          hasCapturedSource = false;
        }
      }

      // Check if a one-shot state has finished.
      const duration = getOneShotDuration(currentState);
      if (duration > 0 && stateElapsed >= duration) {
        // One-shot finished: freeze its time and transition to idle.
        prevStateElapsed = stateElapsed;
        stateElapsed = 0;
        previousState = currentState;
        currentState = ANIMATION_STATES.IDLE;
        blendProgress = 0;
      }

      // Reset parts before applying the new pose.
      resetParts();

      // Compute time parameters for both states.
      // The previous state uses its frozen elapsed time (if one-shot) or the
      // global phase (if looping). The current state uses its own elapsed time.
      const prevTime = computeTime(previousState, prevStateElapsed);
      const currTime = computeTime(currentState, stateElapsed);

      // Apply the pose, with blending if we're mid-transition.
      if (blendProgress < 1.0) {
        applyBlendedPose(previousState, currentState, blendProgress, prevTime, currTime);
      } else {
        applyPose(currentState, currTime);
      }
    },

    /**
     * Get the current animation state.
     * @returns {string}
     */
    getState() {
      return currentState;
    },

    /**
     * Dispose the controller. Resets all parts to their original positions.
     */
    dispose() {
      resetParts();
    },
  };
}