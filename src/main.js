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

// The hero: chosen with the ?hero= URL parameter (issue #24): Rubarb, the
// small red T-Rex (issue #25) by default, or Chickaletta, the small yellow
// chick, with ?hero=chickaletta. The full start-screen hero select is issue
// #27; this hook is the minimal way to play as either hero. Both heroes' feet
// sit at y = 0, so the group is placed exactly at the hero's position on the
// ground plane.
const HEROES = {
  rubarb: { build: buildRubarb },
  chickaletta: { build: buildChickaletta },
};
const requestedHero = new URLSearchParams(window.location.search).get('hero');
const heroName = Object.hasOwn(HEROES, requestedHero) ? requestedHero : 'rubarb';
const hero = HEROES[heroName].build();
const heroMesh = hero.group;
scene.add(heroMesh);

// Action map: game code asks for actions ("moveForward", "confirm"), never
// for raw keys, so every control drives the same actions (issue #11).
const input = createInput();
// On-screen joystick for touch devices (issue #19): invisible on devices
// without touch, and it holds the same movement actions as the keyboard.
createJoystick({ container, input });

// The hero's ground position lives in one mutable object so the follow
// camera (below) can read it fresh every frame.
const state = { x: level.spawn.x, z: level.spawn.z };

// Third-person follow camera: hovers behind and above the hero, eases toward
// the target and pulls in when an obstacle would block the view (issue #18).
// The engine defaults were tuned for the 1-cube placeholder; both heroes are
// 5 cubes tall, so this wiring pulls back and looks at their chest to keep
// the meadow in frame.
const FOLLOW_OFFSET = { x: 0, y: 6, z: 11 };
const LOOK_HEIGHT = 2.5;
const followCam = createFollowCamera({
  hero: state,
  obstacles: level.obstacles,
  offset: FOLLOW_OFFSET,
});
followCam.snap();

// Fixed-timestep game loop: the simulation runs in whole 1/60 s steps and
// the scene is drawn once per animation frame (src/engine/loop.js).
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

    // The follow camera owns the camera position; the hero stays in view.
    camera.position.set(followCam.position.x, followCam.position.y, followCam.position.z);
    camera.lookAt(state.x, LOOK_HEIGHT, state.z);

    renderer.render(scene, camera);

    // Reset the "pressed this frame" action flags once per animation frame.
    input.endFrame();
  },
});

loop.start();
