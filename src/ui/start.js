// Start screen with hero select (Milestone 3, issue #27).
//
// Shows a full-screen overlay before the game begins. The player picks
// Chickaletta or Rubarb on a large hero button; the choice is passed to the
// game loop via the onSelect callback. Buttons are usable by mouse, touch and
// keyboard (ArrowLeft/ArrowRight to move focus, Enter or Space to confirm).
//
// Each button contains a live Three.js 3D preview of the hero rendered into a
// small WebGLRenderer canvas — no emoji, clip-art or text stand-ins.
//
// API:
//   createStartScreen({ container, onSelect, heroes? }) -> { element, destroy }

import * as THREE from 'three';
import { buildRubarb } from '../hero/rubarb.js';
import { buildChickaletta } from '../hero/chickaletta.js';

/** Minimum button label font size in px (issue #27: at least 32 px). */
export const MIN_LABEL_FONT_SIZE = 32;

/** Default hero list when no custom heroes are supplied. */
export const DEFAULT_HEROES = [
  { name: 'rubarb', build: buildRubarb, label: 'Rubarb' },
  { name: 'chickaletta', build: buildChickaletta, label: 'Chickaletta' },
];

/**
 * Build a small 3D preview of a hero for use inside a button.
 * Returns a canvas element with a live Three.js scene.
 *
 * @param {() => { group: THREE.Group, dispose: () => void }} buildFn
 * @returns {{ canvas: HTMLCanvasElement, dispose: () => void }}
 */
function buildHeroPreview(buildFn) {
  const canvas = document.createElement('canvas');
  // Size the preview canvas; the renderer will match this.
  const size = 160;
  canvas.width = size;
  canvas.height = size;
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  canvas.style.display = 'block';
  canvas.setAttribute('aria-hidden', 'true');

  let renderer;
  let model;
  let animId;

  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(size, size, false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x222233);

    // Simple lighting for the preview.
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const light = new THREE.DirectionalLight(0xffffff, 0.9);
    light.position.set(3, 6, 4);
    scene.add(light);

    // Camera: slightly above and in front, looking at the hero's chest.
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
    camera.position.set(0, 4, 9);
    camera.lookAt(0, 2.5, 0);

    model = buildFn();
    scene.add(model.group);

    // Slow rotation so the preview feels alive.
    let angle = 0;
    const animate = () => {
      angle += 0.012;
      model.group.rotation.y = angle;
      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    };
    animate();
  } catch {
    // WebGL not available (e.g. in tests): leave the canvas blank.
    // The canvas element is still present so the DOM structure is correct.
  }

  const dispose = () => {
    if (animId) cancelAnimationFrame(animId);
    if (model) model.dispose();
    if (renderer) renderer.dispose();
  };

  return { canvas, dispose };
}

/**
 * Create the start screen overlay.
 *
 * @param {object} options
 * @param {HTMLElement} options.container  Element to append the overlay into.
 * @param {(heroName: string) => void} options.onSelect
 *   Called with the hero name when the player chooses a hero.
 * @param {Array<{ name: string, build: () => object, label: string }>} [options.heroes]
 *   Hero list; defaults to DEFAULT_HEROES (Rubarb and Chickaletta).
 * @returns {{ element: HTMLElement, destroy: () => void }}
 */
export function createStartScreen({ container, onSelect, heroes = DEFAULT_HEROES } = {}) {
  if (!container) {
    throw new TypeError('createStartScreen: { container, onSelect } are required');
  }
  if (typeof onSelect !== 'function') {
    throw new TypeError('createStartScreen: onSelect must be a function');
  }

  let destroyed = false;
  const previews = []; // disposal handles for the 3D previews

  // --- Overlay ---
  const overlay = document.createElement('div');
  overlay.className = 'start-screen';
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '100',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(10, 10, 30, 0.92)',
    gap: '32px',
  });

  // --- Title ---
  const title = document.createElement('h1');
  title.textContent = 'Times Table Terror 3D';
  title.style.cssText = [
    'color: #fff',
    'font-size: 48px',
    'font-weight: 900',
    'margin: 0',
    'letter-spacing: 2px',
    'text-shadow: 0 4px 12px #000a',
    'user-select: none',
  ].join(';');
  overlay.appendChild(title);

  const subtitle = document.createElement('p');
  subtitle.textContent = 'Choose your hero';
  subtitle.style.cssText = [
    'color: #ccc',
    'font-size: 24px',
    'margin: 0',
    'user-select: none',
  ].join(';');
  overlay.appendChild(subtitle);

  // --- Button row ---
  const row = document.createElement('div');
  row.style.cssText = 'display: flex; gap: 32px; align-items: flex-end;';
  overlay.appendChild(row);

  // Track which button has keyboard focus.
  let focusIndex = 0;
  const buttons = [];

  const focusButton = (index) => {
    focusIndex = index;
    buttons.forEach((btn, i) => {
      if (i === index) {
        btn.setAttribute('aria-pressed', 'true');
        btn.style.outline = '4px solid #fff';
        btn.style.outlineOffset = '4px';
      } else {
        btn.setAttribute('aria-pressed', 'false');
        btn.style.removeProperty('outline');
      }
    });
    buttons[index].focus();
  };

  const selectHero = (heroName) => {
    if (destroyed) return;
    onSelect(heroName);
    destroy();
  };

  for (let i = 0; i < heroes.length; i++) {
    const hero = heroes[i];

    // Each hero gets a button with a 3D preview and a label.
    const btn = document.createElement('button');
    btn.className = 'start-hero-btn';
    btn.dataset.hero = hero.name;
    btn.setAttribute('aria-label', `Play as ${hero.label}`);
    btn.setAttribute('aria-pressed', 'false');
    btn.type = 'button';
    btn.style.cssText = [
      'display: flex',
      'flex-direction: column',
      'align-items: center',
      'gap: 12px',
      'padding: 20px 28px',
      'background: rgba(255,255,255,0.08)',
      'border: 3px solid rgba(255,255,255,0.25)',
      'border-radius: 16px',
      'cursor: pointer',
      'transition: background 0.15s, border-color 0.15s',
      'min-width: 200px',
    ].join(';');

    // 3D preview canvas (real 3D model, not a stand-in).
    const preview = buildHeroPreview(hero.build);
    previews.push(preview.dispose);
    btn.appendChild(preview.canvas);

    // Label: at least 32 px (issue #27 requirement).
    const label = document.createElement('span');
    label.textContent = hero.label;
    label.style.cssText = [
      `font-size: ${MIN_LABEL_FONT_SIZE}px`,
      'font-weight: 700',
      'color: #fff',
      'user-select: none',
      'pointer-events: none',
    ].join(';');
    btn.appendChild(label);

    // Hover effect.
    btn.addEventListener('mouseenter', () => {
      if (!destroyed) {
        btn.style.background = 'rgba(255,255,255,0.16)';
        btn.style.borderColor = 'rgba(255,255,255,0.6)';
      }
    });
    btn.addEventListener('mouseleave', () => {
      if (!destroyed) {
        btn.style.background = 'rgba(255,255,255,0.08)';
        btn.style.borderColor = 'rgba(255,255,255,0.25)';
      }
    });

    // Click / tap selects this hero.
    btn.addEventListener('click', () => {
      if (!destroyed) selectHero(hero.name);
    });

    buttons.push(btn);
    row.appendChild(btn);
  }

  // Set initial focus to the first hero.
  focusButton(0);

  // --- Keyboard navigation ---
  const onKeyDown = (e) => {
    if (destroyed) return;
    if (e.code === 'ArrowRight' || e.code === 'ArrowDown') {
      e.preventDefault();
      focusButton((focusIndex + 1) % buttons.length);
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') {
      e.preventDefault();
      focusButton((focusIndex - 1 + buttons.length) % buttons.length);
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      selectHero(buttons[focusIndex].dataset.hero);
    }
  };

  document.addEventListener('keydown', onKeyDown);

  // --- Append overlay ---
  container.appendChild(overlay);

  // --- Destroy ---
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    document.removeEventListener('keydown', onKeyDown);
    for (const dispose of previews) dispose();
    overlay.remove();
  };

  return { element: overlay, destroy };
}
