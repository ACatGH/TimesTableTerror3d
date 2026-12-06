// Entry point: shows the start screen, then starts the game with the chosen
// hero. The hero is selected on the start screen (issue #27); the ?hero= URL
// parameter (issue #24) is kept as a fallback for direct URL access and skips
// the start screen entirely.

import * as THREE from 'three';
import { buildMeadow } from './world/level.js';
import { stepHero } from './hero/movement.js';
import { buildRubarb } from './hero/rubarb.js';
import { buildChickaletta } from './hero/chickaletta.js';
import { createInput } from './engine/input.js';
import { createJoystick } from './ui/joystick.js';
import { createGameRenderer } from './engine/renderer.js';
import { createGameLoop } from './engine/loop.js';
import { createFollowCamera } from './engine/follow-camera.js';
import { createStartScreen } from './ui/start.js';

// Hero builders keyed by name, used both by the start screen and by the
// ?hero= URL parameter fallback.
const HERO_BUILDERS = {
  rubarb: buildRubarb,
  chickaletta: buildChickaletta,
};

const container = document.getElementById('game');

/**
 * Start the game with the given hero. Called when the player picks a hero on
 * the start screen, or immediately when ?hero= is present in the URL.
 *
 * @param {string} heroName  'rubarb' or 'chickaletta'
 */
function startGame(heroName) {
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
  const hero = HERO_BUILDERS[heroName].build();
  const heroMesh = hero.group;
  scene.add(heroMesh);

  // Action map: game code asks for actions ("moveForward", "confirm"), never
  // for raw keys, so every control drives the same actions (issue #11).
  const input = createInput();
  // On-screen joystick for touch devices (issue #19).
  createJoystick({ container, input });

  // The hero's ground position lives in one mutable object so the follow
  // camera (below) can read it fresh every frame.
  const state = { x: level.spawn.x, z: level.spawn.z };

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
      const next = stepHero(state, input.read(), dt, level.obstacles);
      state.x = next.x;
      state.z = next.z;
      followCam.update(dt);
    },
    render() {
      heroMesh.position.x = state.x;
      heroMesh.position.z = state.z;

      camera.position.set(followCam.position.x, followCam.position.y, followCam.position.z);
      camera.lookAt(state.x, LOOK_HEIGHT, state.z);

      renderer.render(scene, camera);
      input.endFrame();
    },
  });

  loop.start();
}

// Check for the ?hero= URL parameter (issue #24): if present and valid, skip
// the start screen and go straight into the game. Otherwise show the start
// screen and wait for the player to pick a hero (issue #27).
const requestedHero = new URLSearchParams(window.location.search).get('hero');
if (Object.hasOwn(HERO_BUILDERS, requestedHero)) {
  // Direct URL access: skip the start screen.
  startGame(requestedHero);
} else {
  // Show the start screen; the game begins when a hero is chosen.
  createStartScreen({
    container: document.body,
    onSelect(heroName) {
      startGame(heroName);
    },
  });
}
