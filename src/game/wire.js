// Game wiring: connects a hero name to the game loop and meadow (issue #27).
//
// This module is the testable seam between the start screen and the game.
// It exports two functions:
//   - startGame(heroName, { container }) — builds the full game scene
//   - resolveHeroName(search, builders)  — parses ?hero= from a URL string
//
// Both are pure (no module-level side effects), so tests can import and call
// them directly. main.js is the only place that runs the boot sequence.

import * as THREE from 'three';
import { buildMeadow } from '../world/level.js';
import { stepHero } from '../hero/movement.js';
import { createInput } from '../engine/input.js';
import { createJoystick } from '../ui/joystick.js';
import { createGameRenderer } from '../engine/renderer.js';
import { createGameLoop } from '../engine/loop.js';
import { createFollowCamera } from '../engine/follow-camera.js';
import { createAnimationController, ANIMATION_STATES } from '../hero/animation.js';
import { heroBuilderMap } from './heroes.js';

/**
 * Resolve the hero name from a URL query string, falling back to null.
 *
 * Used by main.js to check the ?hero= parameter (issue #24). Returns the
 * hero name if it matches a known builder, or null otherwise.
 *
 * @param {string} search  e.g. window.location.search
 * @param {Record<string, { build: () => object, label: string }>} builders
 * @returns {string|null}
 */
export function resolveHeroName(search, builders) {
  const requested = new URLSearchParams(search).get('hero');
  if (requested && Object.hasOwn(builders, requested)) {
    return requested;
  }
  return null;
}

/**
 * Start the game with the given hero.
 *
 * Builds the full scene: renderer, meadow, hero, camera, input and game loop.
 * This is the function called when the player picks a hero on the start
 * screen, or immediately when ?hero= is present in the URL.
 *
 * @param {string} heroName  'rubarb' or 'chickaletta'
 * @param {object} [options]
 * @param {HTMLElement} [options.container]  element the canvas is appended to
 * @param {Record<string, { build: () => object, label: string }>} [options.heroBuilders]
 *   hero name → builder map; defaults to heroBuilderMap()
 * @returns {{ loop: object, renderer: object, scene: object }} for cleanup
 */
export function startGame(heroName, { container = document.body, heroBuilders = heroBuilderMap() } = {}) {
  const builder = heroBuilders[heroName];
  if (!builder) {
    throw new Error(`startGame: unknown hero "${heroName}"`);
  }

  // Build the hero first — validates the hero name and gives us the model
  // before the expensive renderer setup.
  const hero = builder.build();

  // The renderer wrapper owns the renderer, scene, camera and canvas, and
  // keeps them in sync with window resizes (issue #9).
  const { renderer, scene, camera } = createGameRenderer({ container });

  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0x87ceeb, 25, 60);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x446644, 1.0));
  const sun = new THREE.DirectionalLight(0xffffff, 0.8);
  sun.position.set(10, 20, 10);
  scene.add(sun);

  const level = buildMeadow();
  scene.add(level.group);

  // Both heroes' feet sit at y = 0, so the group is placed exactly at the
  // hero's position on the ground plane.
  const heroMesh = hero.group;
  scene.add(heroMesh);

  // Action map: game code asks for actions ("moveForward", "confirm"), never
  // for raw keys, so every control drives the same actions (issue #11).
  const inputController = createInput();
  // On-screen joystick for touch devices (issue #19).
  createJoystick({ container, input: inputController });

  // The hero's ground position lives in one mutable object so the follow
  // camera (below) can read it fresh every frame.
  const state = { x: level.spawn.x, z: level.spawn.z };

  // Animation controller (issue #26): drives the hero's six animations.
  const animation = createAnimationController(hero);

  // Third-person follow camera (issue #18).
  const FOLLOW_OFFSET = { x: 0, y: 6, z: 11 };
  const LOOK_HEIGHT = 2.5;
  const followCam = createFollowCamera({
    hero: state,
    obstacles: level.obstacles,
    offset: FOLLOW_OFFSET,
  });
  followCam.snap();

  // Fixed-timestep game loop (src/engine/loop.js).
  const loop = createGameLoop({
    update(dt) {
      const input = inputController.read();
      const next = stepHero(state, input, dt, level.obstacles);
      const wasMoving = Math.abs(next.x - state.x) > 0.01 || Math.abs(next.z - state.z) > 0.01;
      state.x = next.x;
      state.z = next.z;

      // Update animation state based on movement (issue #26).
      if (wasMoving) {
        animation.setState(ANIMATION_STATES.WALK);
      } else {
        animation.setState(ANIMATION_STATES.IDLE);
      }
      animation.update(dt);

      followCam.update(dt);
    },
    render() {
      heroMesh.position.x = state.x;
      heroMesh.position.z = state.z;

      camera.position.set(followCam.position.x, followCam.position.y, followCam.position.z);
      camera.lookAt(state.x, LOOK_HEIGHT, state.z);

      renderer.render(scene, camera);
      inputController.endFrame();
    },
  });

  loop.start();

  return { loop, renderer, scene };
}