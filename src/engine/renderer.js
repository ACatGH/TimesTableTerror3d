// Renderer wrapper: owns the Three.js renderer, scene, camera and canvas so
// the rest of the game never touches Three.js setup directly.
//
// The pixel ratio is capped at MAX_PIXEL_RATIO so the game stays smooth on
// low-power school Chromebooks (issue #9).

import * as THREE from 'three';

export const MAX_PIXEL_RATIO = 1.5;

/**
 * Create the renderer, scene and camera the game renders with.
 *
 * @param {object} [options]
 * @param {HTMLElement} [options.container] element the canvas is appended to
 * @param {() => THREE.WebGLRenderer} [options.createRenderer] renderer
 *   factory; tests inject a fake because jsdom has no WebGL context
 * @param {number} [options.fov] camera field of view in degrees
 * @param {number} [options.near] camera near plane
 * @param {number} [options.far] camera far plane
 * @returns {{
 *   renderer: THREE.WebGLRenderer,
 *   scene: THREE.Scene,
 *   camera: THREE.PerspectiveCamera,
 *   dispose: () => void,
 * }} the game's rendering objects plus a cleanup function
 */
export function createGameRenderer({
  container = document.body,
  createRenderer = () => new THREE.WebGLRenderer({ antialias: true }),
  fov = 60,
  near = 0.1,
  far = 200,
} = {}) {
  const renderer = createRenderer();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    fov,
    window.innerWidth / window.innerHeight,
    near,
    far,
  );

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  /** Release the renderer and stop listening for resizes. */
  const dispose = () => {
    window.removeEventListener('resize', onResize);
    renderer.dispose();
    renderer.domElement.remove();
  };

  return { renderer, scene, camera, dispose };
}