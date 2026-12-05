import * as THREE from 'three';
import { buildMeadow } from './world/level.js';
import { stepHero, HERO_RADIUS } from './hero/movement.js';
import { createInput, attachJoystick } from './engine/input.js';
import { createGameRenderer } from './engine/renderer.js';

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

const input = createInput(window);
attachJoystick(container, input);

let state = { x: level.spawn.x, z: level.spawn.z };
const camOffset = new THREE.Vector3(0, 4, 8);
const clock = new THREE.Clock();

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05); // cap dt after tab switches
  state = stepHero(state, input.read(), dt, level.obstacles);
  hero.position.x = state.x;
  hero.position.z = state.z;

  // Third-person camera follows the hero from behind.
  camera.position.set(state.x + camOffset.x, camOffset.y, state.z + camOffset.z);
  camera.lookAt(state.x, 1, state.z);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

frame();
