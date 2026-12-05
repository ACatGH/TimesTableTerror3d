import * as THREE from 'three';
import { buildMeadow } from './world/level.js';
import { stepHero, HERO_RADIUS } from './hero/movement.js';
import { createInput, attachJoystick } from './engine/input.js';
import { createGameRenderer } from './engine/renderer.js';
import { createGameLoop } from './engine/loop.js';

const container = document.getElementById('game');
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

// Placeholder hero: a single cube until the heroes milestone.
const hero = new THREE.Mesh(
  new THREE.BoxGeometry(HERO_RADIUS * 2, HERO_RADIUS * 2, HERO_RADIUS * 2),
  new THREE.MeshLambertMaterial({ color: 0xffd23f }),
);
hero.position.y = HERO_RADIUS;
scene.add(hero);

// Action map: game code asks for actions ("moveForward", "confirm"), never
// for raw keys, so the joystick can drive the same actions later (issue #11).
const input = createInput();
attachJoystick(container, input);

let state = { x: level.spawn.x, z: level.spawn.z };
const camOffset = new THREE.Vector3(0, 4, 8);

// Fixed-timestep game loop: the simulation runs in whole 1/60 s steps and
// the scene is drawn once per animation frame (src/engine/loop.js).
const loop = createGameLoop({
  update(dt) {
    state = stepHero(state, input.read(), dt, level.obstacles);
  },
  render() {
    hero.position.x = state.x;
    hero.position.z = state.z;

    // Third-person camera follows the hero from behind.
    camera.position.set(state.x + camOffset.x, camOffset.y, state.z + camOffset.z);
    camera.lookAt(state.x, 1, state.z);

    renderer.render(scene, camera);

    // Reset the "pressed this frame" action flags once per animation frame.
    input.endFrame();
  },
});

loop.start();
